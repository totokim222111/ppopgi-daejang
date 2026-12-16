import * as T from 'three'
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
// Measure actual shoe travel on the existing skinned meshes, including heel-to-toe roll.
// Strip textures only from the in-memory copy so the measurements run in Node.
const profiles={}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
for(const [id,h] of [['gemhwang',2.35],['chatjip',2.31],['claude',2.39]]){
 const bin=fs.readFileSync('public/cast/'+id+'.glb'),size=bin.readUInt32LE(12),g=JSON.parse(bin.subarray(20,20+size))
 g.materials=g.materials.map(()=>({}));delete g.images;delete g.textures
 const str=Buffer.from(JSON.stringify(g));if(str.length>size)throw Error()
 bin.fill(32,20,20+size);str.copy(bin,20)
 const {scene:m,animations}=await loader.parseAsync(bin.buffer.slice(bin.byteOffset,bin.byteOffset+bin.length),'')
 const mixer=new T.AnimationMixer(m)
 const a=key=>mixer.clipAction(animations.find(c=>c.name.toLowerCase().includes(key)))
 const idle=a("idle").play();mixer.update(0);m.updateMatrixWorld(true)
 const bounds=new T.Box3().setFromObject(m,true)
 const scale=h/(bounds.max.y-bounds.min.y)
 m.scale.setScalar(scale);m.position.y=-bounds.min.y*scale+.006;m.updateMatrixWorld(true)
 const shoes=[]
 const v=new T.Vector3()
 m.traverse(o=>{if(o.isSkinnedMesh){let verts=[]
  for(let i=0;i<o.geometry.attributes.position.count;i++){
   o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld)
   if(v.y<.25)verts.push(i)
  }
  if(verts.length)shoes.push({o,verts})
 }})
 idle.stop()
 const walk=a('walk').play(),steps=80
 const n=shoes.reduce((sum,o)=>sum+o.verts.length,0)
 const samples=[]
 for(let i=0;i<steps;i++){
  mixer.setTime(walk.getClip().duration*i/steps)
  m.updateMatrixWorld(true)
  const y=new Float32Array(n),z=new Float32Array(n)
  let k=0,low=Infinity
  for(const {o,verts} of shoes)for(const j of verts){
   o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld)
   y[k]=v.y;z[k]=v.z;low=Math.min(low,v.y);k++
  }
  samples.push({low,y,z})
 }
 const travel=samples.map(({low,y,z},i)=>{
  const next=samples[(i+1)%steps]
  let dist=0,total=0
  for(let j=0;j<n;j++){
   const w=Math.max(0,.035-(y[j]-low+next.y[j]-next.low)*.5)
   // Ignore the advancing toe just before heel strike, while the other foot supports the body.
   if(w&&z[j]-next.z[j]>.007){dist+=(z[j]-next.z[j])*w;total+=w}
  }
  return total?dist/total:NaN
 })
 // Interpolate through the brief change of support if no sole is planted.
 if(!travel.some(Number.isFinite))throw Error(id+' has no stance phase')
 for(let i=0;i<steps;i++)if(!Number.isFinite(travel[i])){
  let a=1,b=1
  while(!Number.isFinite(travel[(i+steps-a)%steps]))a++
  while(!Number.isFinite(travel[(i+b)%steps]))b++
  travel[i]=(travel[(i+steps-a)%steps]*b+travel[(i+b)%steps]*a)/(a+b)
 }
 // Smooth the transfer between feet without changing the cycle length.
 const distance=[0],lift=[],speed=[]
 let length=0
 for(let i=0;i<steps;i++){
  const advance=([1,2,3,2,1].reduce((s,k,j)=>s+k*travel[(i+j+steps-2)%steps],0))/9
  if(!(advance>0))throw Error(id+' invalid step '+i)
  length+=advance
  distance.push(Math.round(length*1000))
  lift.push(Math.round((.005-samples[i].low)*1000))
  speed.push(advance)
 }
 const slip=(t)=>Math.sqrt(travel.reduce((s,d,i)=>s+(t[i]-d)**2,0)/steps)*steps/length
 console.log(id,'stride',length.toFixed(3),'fixed / matched RMS slip',slip(speed.map(()=>length/steps)).toFixed(3),slip(speed).toFixed(3))
 profiles[id]={tall:h,distance,lift}
}
fs.writeFileSync('src/strides.js','// Millimetres in hall space. Regenerate with node tools/measure-walk.mjs.\nexport const strides='+JSON.stringify(profiles,null,0)+'\n')
