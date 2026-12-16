import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshSurfaceSampler} from 'three/addons/math/MeshSurfaceSampler.js'
import {rng,clamp} from './sim.js'
import {proxies} from './proxies.js'
import {readIndices} from './draw-indices.js'
import {lit,paint,mesh,box,ring,group,shadow,canvas,print,steel,lite,compact,V} from './stage.js'
const library={},loader=new GLTFLoader()
const packs=import.meta.glob('./generated/stock*.bin',{query:'?url',import:'default',eager:true})
async function loadToy(k,pack){
 const dir=compact?'/compact/':'/prizes/'
 const [{scene},lists]=await Promise.all([loader.loadAsync(dir+k+'.glb'),pack])
 const levels=lists[k]
 const parts=[],{center,size}=proxies[k]
 scene.traverse(o=>{
  if(!o.isMesh)return
  const geo=o.geometry
  geo.translate(-center[0],-center[1],-center[2])
  geo.scale(2/size[0],2/size[1],2/size[2])
  parts.push({geo,tex:o.material.normalMap,veil:o.material.transparent})
 })
 const body=parts.find(p=>!p.veil)
 if(!body)throw new Error('Missing plush body '+k)
 if(levels){
  const geo=body.geo
  // The sampler and contact heightfield continue to see the original surface.
  // Render passes share attributes and one GPU index buffer across every copy.
  body.sampler=new MeshSurfaceSampler(new T.Mesh(geo)).build()
  const arrays=[geo.index.array,...levels]
  const index=new Uint16Array(arrays.reduce((n,a)=>n+a.length,0))
  let start=0
  body.ranges=arrays.map(a=>{
   const range={start,count:a.length}
   index.set(a,start);start+=a.length
   return range
  })
  geo.setIndex(new T.BufferAttribute(index,1))
  geo.setDrawRange(0,arrays[0].length)
 }
 library[k]={...body,veil:parts.find(p=>p.veil)}
}
export async function loadToys(machine){
 if(machine.box)return
 const lists=compact?{}:readIndices(packs['./generated/stock'+machine.id+'.bin'])
 // Let all in-flight loads settle before disposing or changing LOD.
 const batchSize=lite||compact?2:machine.pool.length
 for(let i=0;i<machine.pool.length;i+=batchSize){
  await new Promise(requestAnimationFrame)
  const batch=await Promise.allSettled(machine.pool.slice(i,i+batchSize).map(k=>loadToy(k,lists)))
  const failed=batch.find(r=>r.status==='rejected')
  if(failed)throw failed.reason
 }
}
export function releaseToys(){
 for(const [k,lib] of Object.entries(library)){
  for(const part of [lib,lib.veil])if(part){
   part.geo.dispose()
   part.tex?.dispose()
   part.tex?.image?.close?.()
  }
  lib.low?.dispose()
  lib.high?.dispose()
  delete library[k]
 }
}
function fibers(lib,n){
 const sample=(lib.sampler??=new MeshSurfaceSampler(new T.Mesh(lib.geo)).build()).setRandomGenerator(rng(502))
 const col=new Float32Array(n*9),color=new T.Color(),pos=new Float32Array(n*9),norm=new Float32Array(n*9),uv=new Float32Array(n*6),len=new Float32Array(n*3)
 const p=new V(),up=new V(),tangent=new V(),dir=new V(),tex=new T.Vector2(),v=new V(),random=rng(174)
 for(let i=0;i<n;i++){
  sample.sample(p,up,color,tex)
  tangent.set(random()-.5,random()-.5,random()-.5).cross(up).normalize()
  let height=.012+random()*.028,width=.0019+random()*.0039
  dir.copy(up).multiplyScalar(height).addScaledVector(tangent,(random()-.5)*.023)
  dir.y-=.012
  for(let j=0;j<3;j++){
   const idx=i*3+j
   v.copy(p)
   if(j===2)v.add(dir)
   else v.addScaledVector(tangent,j?width:-width).addScaledVector(up,-.005)
   color.toArray(col,idx*3);v.toArray(pos,idx*3);up.toArray(norm,idx*3);tex.toArray(uv,idx*2)
   len[idx]=j===2?1:0
  }
 }
 const g=new T.BufferGeometry()
 for(const [name,values,w] of [['color',col,3],['position',pos,3],['normal',norm,3],['uv',uv,2],['tuft',len,1]])g.setAttribute(name,new T.BufferAttribute(values,w))
 return g
}
const inject=`
uniform vec4 jaw[6];
uniform vec4 adjacent[6];
uniform float pressure;
uniform float radius;
varying float occlusion;
varying float contact;
varying vec3 obj;
#ifdef PILE
 attribute float tuft;
 varying float fibre;
#endif
`
const deform=`
vec3 transformed=position;
vec3 wp=(modelMatrix*vec4(transformed,1.)).xyz;
vec3 center=modelMatrix[3].xyz;
vec3 delta=vec3(0.);
contact=0.; occlusion=1.;
for(int i=0;i<6;i++){
 vec4 ball=adjacent[i];
 if(ball.w<=.0)continue;
 vec3 gap=wp-ball.xyz;
 float d=length(gap*vec3(1.,.855,1.))/ball.w;
 occlusion*=.21+.79*smoothstep(.85,1.73,d);
 // Compress the edge touching another toy and gather the adjacent fabric.
 float sink=1.-smoothstep(.55,1.03,d);
 float rim=smoothstep(.87,1.,d)*(1.-smoothstep(1.,1.17,d));
 delta+=normalize(gap+.00001)*radius*(.115*sink-.011*rim);
}
if(pressure>.001)for(int i=0;i<3;i++){
 vec3 seg=jaw[i+3].xyz-jaw[i].xyz;
 vec3 q=wp-jaw[i].xyz;
 q-=clamp(dot(q,seg)/max(.0001,dot(seg,seg)),-.32,1.)*seg;
 float d=length(q)/radius;
 float pit=exp(-d*d*7.1);
 float raised=exp(-pow(abs(d-.51),2.)*68.);
 vec3 radial=normalize(wp-center+vec3(.000001));
 delta+=radial*pressure*radius*(.085*raised-.312*pit);
 #ifdef PILE
 delta+=tuft*pressure*radius*(radial*.058-normalize(q+.0001)*.036)*raised;
 #endif
 contact+=pressure*pit;
}
transformed+=vec3(dot(delta,modelMatrix[0].xyz)/dot(modelMatrix[0].xyz,modelMatrix[0].xyz),dot(delta,modelMatrix[1].xyz)/dot(modelMatrix[1].xyz,modelMatrix[1].xyz),dot(delta,modelMatrix[2].xyz)/dot(modelMatrix[2].xyz,modelMatrix[2].xyz));
obj=position;
occlusion*=.36+.64*smoothstep(0.,radius*.76,wp.y);
#ifdef PILE
 fibre=tuft;
#endif
`
const surface=`
varying vec3 obj;
varying float contact;
varying float occlusion;
#ifdef PILE
 varying float fibre;
#endif
float grain(vec3 p){
 vec3 a=fract(p*vec3(.1031,.103,.0973)); a+=dot(a,a.yxz+33.33);return fract((a.x+a.y)*a.z);
}`
function fabric(tex,U,pile,veil=false){
 const mat=paint('#ffffff',.94,0,{vertexColors:true,normalMap:pile?null:tex,normalScale:new T.Vector2(.58,.58),envMapIntensity:.44,
   side:pile||veil?T.DoubleSide:T.FrontSide,transparent:veil,depthWrite:!veil})
 mat.defines=pile?{PILE:1}:{}
 mat.customProgramCacheKey=()=>pile?'plush-pile':'plush-fabric'
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,U)
  shader.vertexShader=inject+shader.vertexShader.replace('#include <begin_vertex>',deform)
  shader.fragmentShader=surface+'\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    #ifdef PILE
     normal*=faceDirection;
    #endif
   `).replace('#include <map_fragment>',`
    float pixel=length(fwidth(obj));
    float nap=grain(floor(obj*vec3(300.,151.,300.)))-.5;
    float fine=grain(floor(obj*640.))-.5;
    diffuseColor.rgb*=1.01+(.122*nap+.095*fine)*(1.-.8*smoothstep(.003,.02,pixel));
    diffuseColor.rgb*=1.-.7*min(contact,1.);
    diffuseColor.rgb*=occlusion;
    #ifdef PILE
    diffuseColor.rgb*=.97+fibre*.32;
    #endif
  `).replace('#include <opaque_fragment>',`
    float velvet=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
    outgoingLight+=velvet*(.044+.32*diffuseColor.rgb)*occlusion;
    #include <opaque_fragment>
  `)
 }
 return mat
}
// Soft nap without the full fur geometry, normal map or collision shader.
function lightFabric(){
 const material=new T.MeshLambertMaterial({vertexColors:true})
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 cloth;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n cloth=position;')
  shader.fragmentShader='varying vec3 cloth;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 p=fract(floor(cloth*vec3(220.,132.,220.))*.1031);
   p+=dot(p,p.yzx+33.33);
   float nap=fract((p.x+p.y)*p.z)-.5;
   float edge=1.-abs(dot(normal,normalize(vViewPosition)));
   outgoingLight=outgoingLight*(1.07+.13*nap)+(.026+.24*diffuseColor.rgb)*edge*edge*edge;
   #include <opaque_fragment>
  `)
 }
 return material
}
const colors=['#fa7a91','#35cab7','#b695f0','#f89c34']
function mystery(g,i){
 const map=canvas(256,256,(c,w,h)=>{
  c.fillStyle=colors[i%4];c.fillRect(0,0,w,h);c.strokeStyle='#fff9da';c.lineWidth=3;c.strokeRect(12,12,232,232)
  print(c,'?',128,117,169,'#fff6dd',7);print(c,'비밀친구',128,210,33,'#fff6dd',4)
 })
 return box(g,paint('#ffffff',.35,.08,{map}),0,0,0,2,2,2,.06)
}
// Refine the ellipsoid contacts against the actual surface of the rotating toys.
// Bottom-up heightfield prevents a pitched foot from hovering above a lower toy.
export class Bedding {
 constructor(){
  this.height=new Float32Array(88*72)
  this.cells=new Int32Array(6400)
  this.samples=new Float32Array(6400)
  this.histogram=new Uint16Array(49)
  this.sorted=[]
 }
 update(board,items,dt){
  if(board.m.box)return
  if(this.stable&&board.phase==='aim')return
  this.height.fill(0)
  const {sorted,height,cells,samples}=this
  sorted.length=0
  for(const p of items.values())if(!p.b.out&&p.b!==board.held)sorted.push(p)
  sorted.sort((a,b)=>a.b.y-b.b.y)
  for(const p of sorted){
   const {b,group:g,doll:d,body}=p
   if(b.y<.04||b.x<-.93&&b.z>.46)continue
   const a=body.geometry.attributes.position.array
   d.updateMatrix()
   const m=d.matrix.elements
   const bins=this.histogram
   bins.fill(0)
   let raise=-1.8,n=0,points=0
   for(let j=0,stride=3*Math.ceil(a.length/(3*cells.length));j<a.length;j+=stride){
    const x=a[j],y=a[j+1],z=a[j+2]
    const u=(b.x+g.scale.x*(m[0]*x+m[4]*y+m[8]*z))*17+44
    const v=(b.z+g.scale.z*(m[2]*x+m[6]*y+m[10]*z))*17+36
    const dy=g.scale.y*(m[1]*x+m[5]*y+m[9]*z)
    const idx=(u|0)+(v|0)*88
    if(idx<0||idx>=height.length)continue
    if(dy<-.27*b.b){
     // A single stray ear or fibre cannot support the entire weight.
     const gap=Math.min(height[idx],b.y-.35*b.b)-b.y-dy
     raise=Math.max(raise,gap)
     bins[clamp(Math.round(32+gap*32/b.r),0,48)]++;points++
    }
    else if(dy>0){cells[n]=idx;samples[n++]=dy}
   }
   if(b.y>1.24*b.b){
    let count=0
    for(let v=48;v>=0;v--){
     count+=bins[v]
     if(count>.048*points){
      raise=Math.max(raise-b.r*.31,(v-32)*b.r/32)
      break
     }
    }
   }
   const atRest=clamp(1-Math.abs(b.vy)*1.56,0,1)
   const align=clamp(raise-.13*b.soft*b.r,-b.r*.53,b.r*.06)*atRest
   p.lining=p.lining==null?align:lerpContact(p.lining,align,dt)
   for(let i=0;i<n;i++){
    const cell=cells[i],y=samples[i]+b.y+p.lining
    if(y>height[cell])height[cell]=y
   }
  }
  for(const p of items.values()){
   if(p.b===board.held||p.b.out)p.lining=0
   p.group.position.y=p.b.y+(p.lining||0)
  }
  this.stable=board.phase==='aim'
 }
}
const lerpContact=(a,b,dt)=>a+(b-a)*(1-Math.exp(-dt*16))
export class Plush{
 constructor(sc,m,t,i){
  this.b=t;this.group=group(sc);this.doll=group(this.group)
  this.shade=shadow(sc,0,.018,0,t.r*3.35,t.r*3.22)
  if(m.box){
   this.body=mystery(this.doll,i);this.body.userData.toy=t;return
  }
  let lib=this.lib=library[t.k]
  if(compact){
   // Baked vertex colors keep the stitched faces without a second draw for pile.
   this.body=mesh(this.doll,lib.geo,lightFabric())
   this.body.userData.toy=t
   if(lib.veil)this.veil=mesh(this.doll,lib.veil.geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false}))
  }else{
   const u=this.u={pressure:{value:0},radius:{value:t.r},jaw:{value:[0,1,2,3,4,5].map(()=>new T.Vector4())},adjacent:{value:Array.from({length:6},()=>new T.Vector4(20,20,20,0))}}
   this.body=mesh(this.doll,lib.geo,fabric(lib.tex,u,false))
   this.body.userData.toy=t
   if(!lib.low)lib.low=fibers(lib,lite?2100:4800)
   this.hair=mesh(this.doll,lib.low,fabric(lib.tex,u,true))
   this.hair.castShadow=false
   this.hair.layers.set(2) // Full fibers are too small to resolve in the blurred mirror.
   if(lib.ranges){
    const use=i=>{
     const {start,count}=lib.ranges[i]
     lib.geo.setDrawRange(start,count)
    }
    this.body.onBeforeShadow=()=>use(3)
    this.body.onBeforeRender=(renderer,scene,camera)=>{
     if(camera.layers.isEnabled(1))return use(3)
     const p=this.body.matrixWorld.elements,m=camera.matrixWorldInverse.elements
     const depth=-(p[12]*m[2]+p[13]*m[6]+p[14]*m[10]+m[14])
     const pixels=Math.max(t.X,t.Y,t.Z)*renderer.domElement.height*camera.projectionMatrix.elements[5]/Math.max(.01,depth)
     // Hysteresis avoids flickering as the camera follows the claw.
     this.near=pixels>(this.near?340:390)
     this.medium=pixels>(this.medium?185:215)
     use(this.targeted||this.near?0:this.medium?1:2)
    }
    this.hair.onBeforeRender=()=>{
     const geo=this.hair.geometry
     const count=this.targeted||this.near?geo.attributes.position.count:(this.medium?1200:580)*(lite?3:6)
     geo.setDrawRange(0,count)
    }
   }
   if(lib.veil)this.veil=mesh(this.doll,lib.veil.geo,fabric(lib.veil.tex,u,false,true))
  }
  // The models include sewn hanging loops. Limited editions have a gold ring at the stitch.
  if(t.special){
   const gold=this.gold=paint(0xffac18,.26,.78)
   ring(this.doll,gold,0,1.08,0,.137,.032)
  }
 }
 tick(board,tips,dt){
  const {b,group:g,doll:d,u,shade}=this
  const a=b.soft*(b.load+b.impact)
  g.visible=shade.visible=b.y>-.91
  g.position.set(b.x,b.y+(this.lining||0),b.z)
  g.scale.set(1+a*.38,1-a,1+a*.38)
  d.scale.set(b.X,b.Y,b.Z);d.rotation.set(b.rx,b.ry,b.rz,'YXZ')
  shade.position.set(b.x,.012,b.z);shade.material.opacity=clamp(1.31-b.y,0,.95)
  if(!u)return
  const targeted=b===board.held||board.hit===b&&['close','strike'].includes(board.phase)
  let pressure=targeted?Math.min(1,board.claw.closed/board.stop):0
  if(!targeted&&(board.phase==='lower'||board.phase==='close')){
   for(let i=0;i<3;i++){
    const t=tips[i]
    pressure=Math.max(pressure,clamp(1.18-Math.hypot((t.x-b.x)/b.r,(t.y-b.y)/b.b,(t.z-b.z)/b.r),0,.56))
   }
  }
  u.pressure.value+=(pressure*b.soft-u.pressure.value)*(1-Math.exp(-dt*(targeted?27:10)))
  if(pressure>0)for(let i=0;i<6;i++)u.jaw.value[i].copy(tips[i])
  this.targeted=targeted
  if(targeted&&!this.lib.high)this.lib.high=fibers(this.lib,lite?15000:51000)
  this.hair.geometry=targeted?this.lib.high:this.lib.low
  const ns=u.adjacent.value
  let j=0
  for(let other of board.toys){
   if(other===b||other.out)continue
   const dx=b.x-other.x,dy=b.y-other.y,dz=b.z-other.z
   if(dx*dx+dy*dy+dz*dz<((b.r+other.r)*1.26)**2){
    const score=(dx*dx+dy*dy*.735+dz*dz)/(b.r+other.r)**2
    let pos=j
    while(pos>0 && ns[pos-1].score>score)pos--
    if(pos===6)continue
    const slot=ns[Math.min(5,j)]
    for(let n=Math.min(5,j);n>pos;n--)ns[n]=ns[n-1]
    ns[pos]=slot
    slot.set(other.x,other.y,other.z,other.r*(Math.abs(dy)>.98*b.r?1.08:1))
    slot.score=score
    j=Math.min(j+1,6)
   }
  }
  for(;j<6;j++)ns[j].set(20,20,20,0)
 }
 dispose(){
  this.group.removeFromParent();this.shade.removeFromParent()
  this.shade.material.dispose();this.gold?.dispose()
  if(!this.lib)this.body.material.map.dispose()
  this.body.material.dispose();this.hair?.material.dispose();this.veil?.material.dispose()
 }
}
