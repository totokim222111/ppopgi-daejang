import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {readIndices} from './draw-indices.js'
import wardrobe from './generated/wardrobe.bin?url'
import {group,shadow} from './stage.js'
import {android} from './quality.js'
import {strides} from './strides.js'
import {clamp} from './sim.js'

export const roster=['gemhwang','chatjip','claude']
const cast=new Map(),loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
// The hall remains resident behind a cabinet. Discard secondary surface maps
// before decoding on Android, then downsample the color maps before GPU upload.
if(android)loader.register(parser=>({
 name:'mobile-hall',
 beforeRoot(){
  for(const m of parser.json.materials){
   delete m.normalTexture
   if(m.pbrMetallicRoughness)delete m.pbrMetallicRoughness.metallicRoughnessTexture
  }
 }
}))
async function loadPerson(id,drawLists){
 if(cast.has(id))return
 const [{scene,animations,parser},lists]=await Promise.all([loader.loadAsync('/cast/'+id+'.glb'),drawLists])
 scene.traverse(o=>{
  if(!o.isMesh)return
  const ref=parser.associations.get(o)
  const list=lists[id+'/'+ref?.meshes+'/'+ref?.primitives]
  if(list)o.geometry.setIndex(new T.BufferAttribute(list[0],1))
 })
 if(android&&typeof createImageBitmap==='function'){
  const sources=new Set()
  scene.traverse(o=>{if(o.material?.map)sources.add(o.material.map.source)})
  for(const source of sources){
   const img=source.data,scale=320/Math.max(img.width,img.height)
   if(scale>=1)continue
   try{
    source.data=await createImageBitmap(img,{resizeWidth:Math.round(img.width*scale),resizeHeight:Math.round(img.height*scale),resizeQuality:'high',premultiplyAlpha:'none',colorSpaceConversion:'none'})
    img.close?.()
   }catch{/* Use the decoded original when resize is unsupported. */}
  }
 }
 cast.set(id,{scene,animations})
}
export async function loadCast(){
 const lists=readIndices(wardrobe)
 if(android){for(const id of roster)await loadPerson(id,lists)}
 else await Promise.all(roster.map(id=>loadPerson(id,lists)))
}

// Each character has a single hall instance. Motion clips use their own skeleton and rest pose.
export function person(scene,{id,seed=0}){
 const {distance,lift,tall}=strides[id],cycle=distance.at(-1)
 const {scene:model,animations}=cast.get(id)
 const p=group(scene),mixer=new T.AnimationMixer(model)
 p.name=id;p.add(model)
 const clips=new Map(animations.map(c=>[c.name.toLowerCase().replace('_loop',''),c]))
 const action=name=>mixer.clipAction(clips.get(name)).play()
 const idle=action('idle'),walk=action('walk')
 walk.paused=true
 const gesture=action(clips.has('interact')?'interact':'idle_talking')
 const layers=[idle,walk,gesture]
 for(const layer of layers)if(layer)layer.setEffectiveWeight(layer===idle?1:0)
 mixer.update(0)
 model.updateMatrixWorld(true)
 const bounds=new T.Box3().setFromObject(model,true)
 const scale=tall/(bounds.max.y-bounds.min.y)
 model.scale.setScalar(scale)
 const floor=-bounds.min.y*scale+.006
 idle.time=seed%idle.getClip().duration
 model.position.y=floor
 const mats=new Map()
 model.traverse(o=>{
  if(!o.isMesh)return
  o.frustumCulled=false
  o.castShadow=true;o.receiveShadow=true
  const mat=o.material
  if(mats.has(mat))return
  mat.envMapIntensity=.42
  mats.set(mat,{opacity:mat.opacity,transparent:mat.transparent})
 })
 const feet=['L','R'].map(side=>({
  foot:model.getObjectByName('J_Bip_'+side+'_Foot'),
  toe:model.getObjectByName('J_Bip_'+side+'_ToeBase'),
  shade:shadow(p,0,.009,0,.4,.68,.8)
 }))
 const ankle=new T.Vector3(),toe=new T.Vector3(),inverse=new T.Matrix4()
 // Start from a double-support pose, then drive the clip by the distance actually travelled.
 let travelled=distance[6],frame=6
 const st={cheer:0,slump:0,alpha:1,walk:0,wait:0}
 return {p,st,mixer,
  face(yaw,dt,rate=8){
   const gap=yaw-p.rotation.y,d=Math.atan2(Math.sin(gap),Math.cos(gap)),step=clamp(d,-rate*dt,rate*dt)
   p.rotation.y+=step
   return d-step
  },
  pose(dt,time,speed,waiting=0){
   st.walk+=(clamp(speed/.72,0,1)-st.walk)*(1-Math.exp(-dt*(speed>.1?23:14)))
   st.wait+=((waiting?.72:0)-st.wait)*(1-Math.exp(-dt*10))
   if(speed>0){
    travelled=(travelled+speed*dt*1000)%cycle
    if(travelled<distance[frame])frame=0
    while(distance[frame+1]<=travelled)frame++
   }
   const t=(travelled-distance[frame])/(distance[frame+1]-distance[frame])
   walk.time=(frame+t)/lift.length*walk.getClip().duration
   idle.setEffectiveWeight((1-st.walk)*(1-st.wait))
   gesture.setEffectiveWeight((1-st.walk)*st.wait)
   walk.setEffectiveWeight(st.walk)
   const ground=(lift[frame]*(1-t)+lift[(frame+1)%lift.length]*t)*.001
   model.rotation.x=.035*st.slump
   model.position.y=floor+ground*st.walk+.055*st.cheer*Math.abs(Math.sin(time*9))
   mixer.update(dt)
   // A separate contact shadow follows each shoe and fades as it lifts.
   p.updateWorldMatrix(true,false)
   inverse.copy(p.matrixWorld).invert()
   for(const {foot,toe:tip,shade} of feet){
    foot.getWorldPosition(ankle).applyMatrix4(inverse)
    tip.getWorldPosition(toe).applyMatrix4(inverse)
    shade.position.set((ankle.x+toe.x)*.5,.009,(ankle.z+toe.z)*.5)
    shade.rotation.z=Math.atan2(toe.x-ankle.x,toe.z-ankle.z)
    shade.material.opacity=st.alpha*clamp(.92-Math.min(ankle.y-.19,toe.y-.09)*3.6,.03,.94)
   }
  },
  fade(a){
   if(Math.abs(a-st.alpha)<.004)return
   st.alpha=a;p.visible=a>.03
   for(const [mat,original] of mats){
    const fade=original.transparent||a<.995
    if(fade!==mat.transparent){mat.transparent=fade;mat.needsUpdate=true}
    mat.opacity=original.opacity*a
   }
  }
 }
}
