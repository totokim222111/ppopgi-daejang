import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {catalog} from './catalog.js'
import {rng} from './sim.js'
import {compact,android} from './quality.js'
export {compact}
export const {PI}=Math, tau=PI*2,V=T.Vector3
export const paint=(color,roughness=.47,metalness=0,props={})=>new T.MeshStandardMaterial({color,roughness,metalness,...props})
export const lit=(color,p=1,props={})=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(p),...props})
export const steel=paint(0xd1d6df,.185,.96), black=paint(0x191623,.39,.15),milky=paint(0xfff6ed,.28,.07)
export function place(g,m,x=0,y=0,z=0){g.add(m);m.position.set(x,y,z);return m}
export function group(g,...p){return place(g,new T.Group(),...p)}
export function mesh(g,geo,material,...p){
 let m=place(g,new T.Mesh(geo,material),...p)
 m.receiveShadow=m.castShadow=!material.isMeshBasicMaterial&&!material.transparent
 return m
}
const cache=new Map()
function geo(name,f){name=(compact?1:0)+name;if(!cache.has(name))cache.set(name,f());return cache.get(name)}
export function box(g,m,x,y,z,w,h,d,r=0){
 const shape=geo('B'+[w,h,d,r],()=>r?new RoundedBoxGeometry(w,h,d,compact||r<.038?1:2,r):new T.BoxGeometry(w,h,d))
 return mesh(g,shape,m,x,y,z)
}
export function ball(g,m,x,y,z,w,h,d){
 const small=compact||Math.max(w,h,d)<.13
 let o=mesh(g,geo('S'+small,()=>new T.SphereGeometry(1,small?16:24,small?10:16)),m,x,y,z)
 o.scale.set(w,h,d);return o
}
export function cyl(g,m,x,y,z,r,h,r2=r){
 const size=Math.max(r,r2),sides=size<.024?10:size<.06?14:compact?20:size<.14?24:32
 return mesh(g,geo('C'+[r,h,r2],()=>new T.CylinderGeometry(r,r2,h,sides)),m,x,y,z)
}
export function rod(g,m,a,b,r){
 const from=new V(...a),to=new V(...b),delta=to.clone().sub(from),mid=from.lerp(to,.5)
 let x=cyl(g,m,...mid.toArray(),r,delta.length())
 x.quaternion.setFromUnitVectors(new V(0,1,0),delta.normalize())
 return x
}
export function wire(g,m,points,r,n=30){
 let path=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
 return mesh(g,new T.TubeGeometry(path,n,r,8,false),m)
}
export function ring(g,m,x,y,z,r,s){
 return mesh(g,geo('R'+[r,s],()=>new T.TorusGeometry(r,s,s<.01?5:6,compact||s>.02?24:36)),m,x,y,z)
}
export function panel(g,m,x,y,z,w,h){
 const p=mesh(g,geo('p',()=>new T.PlaneGeometry(1,1)),m,x,y,z);p.scale.set(w,h,1);p.castShadow=false;return p
}
export function canvas(w,h,draw){
 const a=document.createElement('canvas');a.width=w;a.height=h
 const c=a.getContext('2d');draw(c,w,h)
 const t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
export function print(c,t,x,y,size,color,stroke=0){
 c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.font=size+'px Jua, sans-serif';c.lineJoin='round'
 if(stroke){c.strokeStyle='#142034';c.lineWidth=stroke;c.strokeText(t,x,y)}
 c.fillText(t,x,y)
}
export const spots=typeof document==='undefined'?null:canvas(256,256,c=>{
 let g=c.createRadialGradient(128,128,0,128,128,128);g.addColorStop(0,'#fff');g.addColorStop(.35,'#ffffff8b');g.addColorStop(1,'#ffffff00')
 c.fillStyle=g;c.fillRect(0,0,256,256)
})
export function shadow(g,x,y,z,w,d,alpha=.72){
 const m=lit(0x150422,1,{map:spots,transparent:true,depthWrite:false,opacity:alpha})
 let v=panel(g,m,x,y,z,w,d);v.rotation.x=-PI/2;return v
}
export function halo(g,color,x,y,z,w,h,strength=.47){
 const a=lit(color,strength,{map:spots,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
 return panel(g,a,x,y,z,w,h)
}
export const images={}
export async function artwork(){
 await Promise.all([...Object.keys(catalog),'reflect','mark'].map(async k=>{
  const i=new Image();i.src=(catalog[k]?'/prizes/':'/')+k+'.webp';await i.decode();images[k]=i
 }))
}
export function environment(renderer){
 const pm=new T.PMREMGenerator(renderer)
 let room=new T.Scene();room.background=new T.Color(0x172239)
 const card=(x,y,z,w,h,color,p)=>{
  const m=panel(room,lit(color,p),x,y,z,w,h);m.lookAt(0,0,0)
 }
 card(2,4,3,5,2.4,0xffefcf,4)
 card(-3,1,2,1.5,6,0xa8faff,3.6)
 card(4,0,1,.63,6,0xff6b9d,4)
 card(0,1,-4,4,1,0xdafcff,3.4)
 card(0,-3,1,5,5,0xc48baa,.4)
 for(let i=-4;i<=4;i++)card(i,.26,4,.18,2.55,i%2?0xff84ac:0x66efff,2.5)
 if(images.reflect){
  const tex=new T.Texture(images.reflect);tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true
  let m=lit(0xffffff,.72,{map:tex,side:T.DoubleSide})
  for(let z of [-4.4,4.4])panel(room,m,0,0,z,14,8)
 }
 const e=pm.fromScene(room,.015,.1,15,{size:lite?128:256}).texture
 pm.dispose()
 room.traverse(o=>{o.material?.map?.dispose();o.material?.dispose()})
 return e
}
export const reduced=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches
export const lite=android||typeof matchMedia!=='undefined'&&matchMedia('(pointer:coarse)').matches || globalThis.navigator?.hardwareConcurrency<5
export const rando=rng(619)
export class Screen{
 constructor(el){
  const r=this.r=new T.WebGLRenderer({canvas:el,alpha:false,antialias:false,powerPreference:'high-performance'})
  r.toneMapping=T.NoToneMapping;r.outputColorSpace=T.LinearSRGBColorSpace
  r.shadowMap.type=T.PCFSoftShadowMap
  this.floating=r.extensions.has('EXT_color_buffer_float')||r.extensions.has('EXT_color_buffer_half_float')
  this.env=this.floating?environment(r):null
  this.ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
  this.pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
   depthWrite:false,depthTest:false,
   uniforms:{t:{value:null},exp:{value:1.02}},
   vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`
   varying vec2 st;
   uniform sampler2D t;
   uniform float exp;
   void main(){
    vec3 c=texture2D(t,st).rgb;
    vec2 xy=st*2.-1.;
    c*=exp*(1.-.185*dot(xy,xy));
    c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);
    c=mix(12.92*c,1.055*pow(max(vec3(0.),c),vec3(.4166667))-.055,step(.0031308,c));
    vec3 p=fract(gl_FragCoord.xyx*.1031);
    p+=dot(p,p.yzx+33.33);
    float hash=fract((p.x+p.y)*p.z);
    gl_FragColor=vec4(c+(hash-.5)*.003,1.);
   }`
  }))
  this.configure()
 }
 configure(){
  const r=this.r,hdr=this.floating&&!compact
  r.shadowMap.enabled=!compact
  this.target?.dispose()
  const aa=!lite||devicePixelRatio<1.3&&innerWidth*innerHeight<520000
  this.target=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
   samples:hdr&&aa?Math.min(4,r.capabilities.maxSamples):0})
  this.pass.material.uniforms.t.value=this.target.texture
  this.scale=1;this.resize()
 }
 resize(){
  this.r.setPixelRatio(Math.min(devicePixelRatio,compact?1.5:2,Math.sqrt((compact?600000:lite?1650000:3150000)/(innerWidth*innerHeight)))*this.scale)
  this.r.setSize(innerWidth,innerHeight,false)
  const size=this.r.getDrawingBufferSize(new T.Vector2());this.target.setSize(size.x,size.y)
 }
 illuminate(scene){
  if(!this.env||scene.environment)return
  scene.environment=this.env
  scene.traverse(o=>{if(o.material?.isMeshStandardMaterial)o.material.envMap=this.env})
 }
 async prepare({scene,camera}){
  this.illuminate(scene)
  await this.r.compileAsync(scene,camera)
 }
 render(view){
  const {r,target,pass}=this
  const {scene,camera}=view
  this.illuminate(scene)
  if(!compact)view.reflect?.(r)
  r.setRenderTarget(target);r.render(scene,camera)
  this.stats={triangles:r.info.render.triangles,calls:r.info.render.calls}
  r.setRenderTarget(null);r.render(pass,this.ortho)
 }
}
export function light(scene,wide=false){
 let key=place(scene,new T.DirectionalLight(0xfff3e4,wide?1.54:1.65),2.2,5.8,3.9)
 key.castShadow=!compact;key.shadow.mapSize.setScalar(lite?1024:2048)
 let size=wide?7:3.5
 Object.assign(key.shadow.camera,{left:-size,right:size,top:size,bottom:-size,near:.1,far:20})
 key.shadow.normalBias=.0045;key.shadow.bias=-.00025;key.shadow.intensity=wide?.74:.52
 place(scene,new T.HemisphereLight(0xfff5ff,0xffbcde,.44))
 place(scene,new T.DirectionalLight(0x89edff,.72),-3,2.2,-2.6)
 place(scene,new T.DirectionalLight(0xff8bac,.56),3,2,-2.3)
 scene.environmentIntensity=.36
 return key
}
export function pointFrom(e,camera){
 const ray=new T.Raycaster()
 ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
 return ray
}
