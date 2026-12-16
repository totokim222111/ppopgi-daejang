import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {group,shadow} from './stage.js'
import {clamp} from './sim.js'

const cast=new Map(),loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
export async function loadCast(){
 await Promise.all(['gemhwang','chatjip','claude'].map(async id=>{
  if(!cast.has(id))cast.set(id,await loader.loadAsync('/cast/'+id+'.glb'))
 }))
}

// Each character has a single hall instance. Motion clips use their own skeleton and rest pose.
export function person(scene,{id,tall,seed=0}){
 const {scene:model,animations}=cast.get(id)
 const p=group(scene),mixer=new T.AnimationMixer(model)
 p.name=id;p.add(model)
 const clips=new Map(animations.map(c=>[c.name.toLowerCase().replace('_loop',''),c]))
 const action=name=>mixer.clipAction(clips.get(name)).play()
 const idle=action('idle'),walk=action('walk')
 const jog=clips.has('jog_fwd')?action('jog_fwd'):null
 const gesture=action(clips.has('interact')?'interact':'idle_talking')
 const layers=[idle,walk,jog,gesture]
 for(const layer of layers)if(layer)layer.setEffectiveWeight(layer===idle?1:0)
 idle.time=seed%idle.getClip().duration
 mixer.update(0)
 model.updateMatrixWorld(true)
 const bounds=new T.Box3().setFromObject(model,true)
 const scale=tall/(bounds.max.y-bounds.min.y)
 model.scale.setScalar(scale)
 model.position.y=-bounds.min.y*scale+.006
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
 const shade=shadow(p,0,.008,0,.5*tall,.34*tall,.6)
 const st={cheer:0,slump:0,alpha:1,walk:0,wait:0}
 return {p,st,mixer,
  face(yaw,dt,rate=8){
   const gap=yaw-p.rotation.y,d=Math.atan2(Math.sin(gap),Math.cos(gap)),step=clamp(d,-rate*dt,rate*dt)
   p.rotation.y+=step
   return d-step
  },
  pose(dt,time,speed,waiting=0){
   const k=1-Math.exp(-dt*14)
   st.walk+=(clamp(speed/.95,0,1)-st.walk)*k
   st.wait+=((waiting?.72:0)-st.wait)*k
   const running=jog?clamp((speed-2.1)/.68,0,1):0
   idle.setEffectiveWeight((1-st.walk)*(1-st.wait))
   gesture.setEffectiveWeight((1-st.walk)*st.wait)
   walk.setEffectiveWeight(st.walk*(1-running)).setEffectiveTimeScale(clamp(speed/1.8,.55,1.45))
   if(jog)jog.setEffectiveWeight(st.walk*running).setEffectiveTimeScale(clamp(speed/3.1,.7,1.2))
   model.rotation.x=.065*st.slump
   model.position.y=-bounds.min.y*scale+.006+.055*st.cheer*Math.abs(Math.sin(time*9))
   mixer.update(dt)
  },
  fade(a){
   if(Math.abs(a-st.alpha)<.004)return
   st.alpha=a;p.visible=a>.03
   shade.material.opacity=.6*a
   for(const [mat,original] of mats){
    const fade=original.transparent||a<.995
    if(fade!==mat.transparent){mat.transparent=fade;mat.needsUpdate=true}
    mat.opacity=original.opacity*a
   }
  }
 }
}
