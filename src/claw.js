import * as T from 'three'
import {pivotAngle,firstFinger,pads,hull,TOP,HEAD,lug as cordLug} from './sim.js'
import {PI,tau,group,paint,lit,place,box,mesh,rod,cyl,ring,wire,steel,black,V,compact} from './stage.js'

// Rolled steel strip sweeping through the three mechanical pivots.
function jawBlank(){
 const curve=new T.CatmullRomCurve3([[0,0],[.104,-.062],[.285,-.217],[.402,-.419],[.427,-.586],[.387,-.724]].map(([x,y])=>new V(x,y,0)))
 const geo=new T.BufferGeometry(),v=[],ix=[],N=40
 const cross=[[-1,-.71],[-.77,-1],[.77,-1],[1,-.71],[1,.71],[.77,1],[-.77,1],[-1,.71]]
 for(let i=0;i<=N;i++){
  let p=curve.getPoint(i/N),d=curve.getTangent(i/N)
  for(let j=0;j<8;j++){
   let [w,h]=cross[j],r=.0235-i/N*.0061
   v.push(p.x-d.y*w*r,p.y+d.x*w*r,h*(.036-i/N*.009))
   if(i===N)continue
   let a=i*8+j,b=i*8+(j+1)%8
   ix.push(a,a+8,b,b,a+8,b+8)
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(ix);geo.computeVertexNormals()
 return geo
}
const blank=jawBlank()
const chrome=paint(0xe7e8f0,.154,.98,{side:T.DoubleSide}),rubber=paint(0x18131b,.76,.12),bolt=paint(0xc9b8a4,.28,.9)
// Fine lathe marks and variable polish break up the hard light bars. On top of that comes what use leaves behind:
// hairline scratches along the strip, dull patches where plush and hands have rubbed the polish away, grease that
// has crept out of the pins and gone dark, and grey dust in the rubber. `worn` is the machine's condition (0 to 1).
const brushed=paint(0xc5c6cc,.243,.955),worn={value:.5}
for(const m of [brushed,chrome,rubber]){
 const soft=m===rubber
 m.customProgramCacheKey=()=>compact?'plain-claw':'milled3'+(soft?'-rubber':'')
 m.onBeforeCompile=shader=>{
  if(compact)return
  shader.uniforms.worn=worn
  shader.vertexShader='varying vec3 machining;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n machining=position;')
  shader.fragmentShader=`varying vec3 machining;uniform float worn;
   float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
   float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),
     mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}
   `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   vec3 seed=fract(floor(machining*vec3(1987.,3161.,2189.))*.1031);
   seed+=dot(seed,seed.zyx+19.19);
   float dust=fract((seed.x+seed.y)*seed.z);
   float groove=sin(machining.y*2125.)*(1.-smoothstep(.8,4.,fwidth(machining.y)*2125.));
   roughnessFactor+=dust*.029+groove*.015;
   diffuseColor.rgb*=.963+groove*.025+.052*dust;
   float rubbed=smoothstep(.42,.74,vn(machining*11.)*.62+vn(machining*31.)*.38);
   float hair=smoothstep(.7,.82,vn(vec3(machining.x*420.,machining.y*10.,machining.z*420.)))*(1.-smoothstep(.5,3.,fwidth(machining.x)*420.));
   float grease=smoothstep(.55,.9,vn(machining*5.3+7.))*smoothstep(.62,.3,vn(machining*47.));
   float pit=smoothstep(.82,.92,vn(machining*63.+3.))*smoothstep(.5,.72,vn(machining*7.+1.));
   float tired=worn*(.5+worn);
   ${soft?`roughnessFactor=min(1.,roughnessFactor+tired*rubbed*.2);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.38,.37),clamp(tired*(rubbed*.42+dust*.2),0.,1.));`
   :`roughnessFactor=min(1.,roughnessFactor+tired*(rubbed*.42+hair*.2+grease*.4+pit*.15));
   diffuseColor.rgb*=1.-clamp(tired*(rubbed*.2+grease*.5),0.,.8);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.02,.9,.74),clamp(tired*grease*.8,0.,1.));
   /* Pitting where the plating has gone: small brown specks. */
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.2,.13),clamp(tired*pit*.5,0.,1.));`}
  `)
 }
}
function pin(g,x,y,z,r){
 const a=cyl(g,bolt,x,y,z,r,.092);a.rotation.x=PI*.5
 for(let s of [-1,1]){
  cyl(g,chrome,x,y,z+s*.048,r*.88,.01).rotation.x=PI*.5
  box(g,black,x,y,z+s*.054,r*1.24,.006,.002).rotation.z=.5
 }
}
// Hinge-plane geometry shared with the solver: pivot of a finger, the lug the link pulls on, the plunger's spider.
const PIVOT=[.152,.657],LUG=.07,LINK=.07,SPIDER=.05
const lug=a=>[PIVOT[0]-LUG*Math.cos(a),PIVOT[1]-LUG*Math.sin(a)]
const spider=closed=>{const [x,y]=lug(pivotAngle(closed));return y-Math.sqrt(LINK*LINK-(x-SPIDER)**2)}
const up=new V(0,1,0),from=new V(),to=new V(),span=new V()
function stretch(o,a,b){
 span.subVectors(b,a);const l=span.length()||1e-6
 o.position.copy(a).addScaledVector(span,.5);o.scale.y=l
 o.quaternion.setFromUnitVectors(up,span.multiplyScalar(1/l))
}
export class Claw{
 constructor(scene,scale,m){
  this.root=group(scene);this.m=m
  if(m)worn.value=m.rig.wear
  this.head=group(this.root)
  this.scale=scale
  this.root.scale.setScalar(scale)
  let g=this.head
  const mark=lit(0x0bbaff,2.1)
  // Coil housing, cap, cable gland and the neck the fingers hang from.
  for(let [mat,y,r,h] of [[brushed,1.014,.164,.397],[chrome,1.24,.18,.046],[chrome,.815,.18,.071],[black,.934,.175,.133],[mark,.989,.176,.009],[rubber,1.3,.077,.091],[steel,1.365,.049,.049],[chrome,.74,.105,.165]])cyl(g,mat,0,y,0,r,h)
  for(let y of [.85,.86,1.169,1.175])ring(g,brushed,0,y,0,.164,.0028).rotation.x=PI/2
  for(let i=0;i<8;i++){
   const a=group(g);a.rotation.y=tau*i/8
   for(let y of [.938,1.204]){
    cyl(a,steel,0,y,.175,.015,.014).rotation.x=PI/2
    box(a,black,0,y,.183,.018,.003,.002).rotation.z=i*.55
   }
  }
  // Bumper plate: the part that lands on a prize. Its underside is where the solver's hub spheres end.
  const low=Math.min(...hull.filter(h=>h[4]==='hub').map(h=>h[1]-h[3]))
  cyl(g,rubber,0,low+.011,0,.2,.022,.185)
  ring(g,chrome,0,low+.022,0,.196,.007).rotation.x=PI/2
  for(let i=0;i<3;i++){
   const a=i*tau/3+firstFinger+PI/3
   rod(g,steel,[.15*Math.cos(a),low+.02,-.15*Math.sin(a)],[.1*Math.cos(a),.665,-.1*Math.sin(a)],.013)
  }
  // Plunger: the coil pulls it up, its spider pulls the three links.
  this.plunger=group(g)
  cyl(this.plunger,steel,0,.11,0,.027,.22)
  cyl(this.plunger,black,0,0,0,.066,.02)
  cyl(this.plunger,bolt,0,.016,0,.04,.012)
  this.jaws=[]
  for(let i=0;i<3;i++){
   const hinge=group(g);hinge.rotation.y=i*tau/3+firstFinger
   box(hinge,chrome,.141,.722,0,.079,.152,.073,.017)
   const arm=group(hinge,PIVOT[0],PIVOT[1],0)
   mesh(arm,blank,chrome)
   // Crank lug on the inside of the pivot and the rubber shoe over the two lowest contact spheres.
   box(arm,chrome,-LUG/2,0,0,LUG+.03,.034,.03,.008)
   const [tip,pad]=pads
   rod(arm,rubber,[pad[0]+.006,pad[1]+.035,0],[tip[0]-.004,tip[1]-.012,0],tip[2]*.9)
   cyl(arm,black,tip[0]-.006,tip[1]-.016,0,tip[2]*.92,.026).rotation.z=-.3
   pin(hinge,PIVOT[0],PIVOT[1]+.003,0,.032)
   pin(arm,.13,-.084,0,.029)
   pin(arm,-LUG,0,0,.017)
   const link=cyl(hinge,steel,0,0,0,.013,1)
   this.jaws.push({arm,link,tip:group(arm,.386,-.707,0),mid:group(arm,.398,-.416,0)})
  }
  this.tips=[0,1,2,3,4,5].map(()=>new T.Vector4())
  // Cable: a braided cord that goes slack and bows, and the curly power lead of the coil beside it.
  this.cable=group(scene)
  this.cord=Array.from({length:10},()=>cyl(this.cable,black,0,0,0,.011,1))
  // The lead runs from a lug on the rim of the cap to a clip beside the pulley, in five lengths of coil that bow
  // out as the head comes up under them. The solver pulls on the same two points.
  const helix=[]
  for(let i=0;i<72;i++)helix.push([.05*Math.cos(i*.6),i/71,.05*Math.sin(i*.6)])
  this.lead=Array.from({length:5},()=>{const part=group(this.cable);wire(part,black,helix,.017,150);return part})
  const [lu,lh,lw]=m?cordLug(m):[.17,1.3,0]
  this.lug=group(g,lu,lh,lw)
  box(g,black,lu*.86,lh-.03,lw*.86,.06,.05,.06,.012)
  cyl(g,bolt,lu,lh+.004,lw,.014,.02)
  // Trolley: frame, reel with its motor, guide pulley, wheels on the bridge.
  this.cart=group(scene)
  box(this.cart,steel,0,.02,0,.56,.12,.42,.04)
  box(this.cart,black,0,-.075,0,.4,.07,.3,.028)
  if(m)box(this.cart,black,m.rig.clip[0]*scale,-.13,m.rig.clip[1]*scale,.05,.05,.05,.01)
  this.reel=group(this.cart,.1,-.04,0)
  cyl(this.reel,black,0,0,0,.075,.1).rotation.x=PI/2
  for(const z of [-.056,.056])cyl(this.reel,chrome,0,0,z,.1,.012).rotation.x=PI/2
  box(this.reel,bolt,.055,0,.064,.03,.03,.006)
  box(this.cart,brushed,.24,-.04,0,.15,.13,.15,.02)
  cyl(this.cart,black,.33,-.04,0,.05,.05).rotation.z=PI/2
  this.sheave=group(this.cart,0,-.1,0)
  cyl(this.sheave,chrome,0,0,0,.045,.03).rotation.x=PI/2
  box(this.sheave,bolt,.03,0,.017,.02,.02,.004)
  for(const x of [-.24,.24])for(const z of [-.18,.18])cyl(this.cart,black,x,.07,z,.045,.04).rotation.x=PI/2
  // Bridge: the beam the trolley runs along, with its end trucks on the side rails and the travel motor.
  this.rail=group(scene)
  for(const z of [-.18,.18])box(this.rail,chrome,0,0,z,4.42,.08,.062,.017)
  for(const x of [-2.05,2.05]){
   box(this.rail,steel,x,.03,0,.2,.14,.5,.03)
   for(const z of [-.2,.2])cyl(this.rail,black,x,.1,z,.05,.05).rotation.z=PI/2
  }
  box(this.rail,brushed,-1.86,.02,.3,.16,.13,.14,.02)
  // Limit switch flags and the drag loop that feeds the trolley.
  for(const x of [-1.6,1.6])box(this.rail,bolt,x,-.05,.2,.03,.05,.012)
  this.loop=wire(this.rail,black,[[-1.9,.08,-.24],[-1.4,-.16,-.27],[-.7,-.2,-.27],[0,.02,-.24]],.016,24)
 }
 move(c){
  const s=this.scale
  this.root.position.set(c.x,c.y,c.z)
  if(c.q)this.head.quaternion.set(c.q[0],c.q[1],c.q[2],c.q[3])
  const y=spider(c.closed)
  this.plunger.position.y=y
  for(let i=0;i<3;i++){
   const {arm,link}=this.jaws[i],a=pivotAngle(c.f?c.f[i]:c.closed),[x,h]=lug(a)
   arm.rotation.z=a
   stretch(link,from.set(SPIDER,y+.004,0),to.set(x,h,0))
  }
  this.head.updateWorldMatrix(true,true)
  for(let i=0;i<3;i++){
   let a=this.jaws[i].tip.matrixWorld.elements
   this.tips[i].set(a[12],a[13],a[14],1)
   let p=this.jaws[i].mid.matrixWorld.elements
   this.tips[i+3].set(p[12],p[13],p[14],1)
  }
  // Cable from the guide pulley to the socket on top of the head. Spare length bows out to the side it leans to.
  const cx=c.cx??c.x,cz=c.cz??c.z,top=TOP-.02
  const sx=c.sx??c.x,sy=c.sy??c.y+HEAD*s,sz=c.sz??c.z
  const run=Math.hypot(sx-cx,sy-top,sz-cz),spare=c.slack||0,bow=Math.sqrt(.375*run*spare)
  let bx=sx-c.x,bz=sz-c.z;const bl=Math.hypot(bx,bz)
  if(bl>.02){bx/=bl;bz/=bl}else{bx=.8;bz=.6}
  const n=this.cord.length
  for(let i=0;i<n;i++){
   const t0=i/n,t1=(i+1)/n,w0=bow*4*t0*t0*(1-t0)*1.6,w1=bow*4*t1*t1*(1-t1)*1.6
   from.set(cx+(sx-cx)*t0+bx*w0,top+(sy-top)*t0,cz+(sz-cz)*t0+bz*w0)
   to.set(cx+(sx-cx)*t1+bx*w1,top+(sy-top)*t1,cz+(sz-cz)*t1+bz*w1)
   stretch(this.cord[i],from,to)
  }
  const e=this.lug.matrixWorld.elements,clip=this.m?.rig.clip||[.12,0]
  const x0=e[12],y0=e[13],z0=e[14],x1=cx+clip[0]*s,y1=TOP-.04,z1=cz+clip[1]*s
  // A coil that is longer than the gap it spans hangs in a bow, away from the string.
  const gapLen=Math.hypot(x1-x0,y1-y0,z1-z0),spareLead=Math.max(0,.9*s+.25*(c.len||0)-gapLen)
  let ox=(x0+x1)/2-(sx+cx)/2,oz=(z0+z1)/2-(sz+cz)/2;const ol=Math.hypot(ox,oz)||1
  const bowLead=.55*Math.sqrt(gapLen*spareLead+.01),mx=(x0+x1)/2+ox/ol*bowLead,my=(y0+y1)/2-.25*bowLead,mz=(z0+z1)/2+oz/ol*bowLead
  const N=this.lead.length
  for(let i=0;i<N;i++){
   const t0=i/N,t1=(i+1)/N,part=this.lead[i]
   from.set((1-t0)*(1-t0)*x0+2*t0*(1-t0)*mx+t0*t0*x1,(1-t0)*(1-t0)*y0+2*t0*(1-t0)*my+t0*t0*y1,(1-t0)*(1-t0)*z0+2*t0*(1-t0)*mz+t0*t0*z1)
   to.set((1-t1)*(1-t1)*x0+2*t1*(1-t1)*mx+t1*t1*x1,(1-t1)*(1-t1)*y0+2*t1*(1-t1)*my+t1*t1*y1,(1-t1)*(1-t1)*z0+2*t1*(1-t1)*mz+t1*t1*z1)
   span.subVectors(to,from);const l=span.length()||1e-6
   part.position.copy(from);part.scale.set(s,l,s)
   part.quaternion.setFromUnitVectors(up,span.multiplyScalar(1/l))
  }
  this.cart.position.set(cx,4.12,cz);this.rail.position.set(0,4.135,cz)
  this.reel.rotation.z=-(c.len||0)/.075;this.sheave.rotation.z=(c.len||0)/.045
  // The drag loop follows the trolley along the bridge.
  this.loop.scale.x=Math.max(.05,(cx+1.9)/1.9)
  this.loop.position.x=-1.9*(1-this.loop.scale.x)
 }
}
