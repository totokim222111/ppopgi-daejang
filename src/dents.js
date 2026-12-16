import * as T from 'three'
import {fingerPoint,headPoint,surface,hull} from './sim.js'

// Where steel meets plush. The dolls come from src/toys.js as they are; this module only adds one more step to their
// vertex shader: stuffing that a finger or the bumper plate has reached is pushed aside, so the metal lies in a dent
// instead of running through the fabric. Everything is read from the claw's real position, so the dent is as deep as
// the solver let the finger sink and closes again as it leaves.

// Centre line of a finger from its tip to its root, in the finger's own plane: [x, y, half thickness] (claw units).
const line=[[.364,-.79,.037],[.39,-.695,.037],[.425,-.575,.027],[.402,-.419,.028],[.285,-.217,.03]]
const P=line.length,N=P*3
const head=`
uniform vec4 rail[${N}];
uniform vec4 press[${N}];
uniform vec4 plate;
uniform vec4 axle;
uniform float dented;
`
// press: outward normal of this doll beside each point of the line, and how far the point has sunk in.
// With f the distance a vertex moves along -n, the surface normal follows from the gradient of f.
const body=`
if(dented>.5){
 vec3 at=(modelMatrix*vec4(transformed,1.)).xyz,push=vec3(0.),face=normalize((vec4(vNormal,0.)*viewMatrix).xyz);
 for(int f=0;f<3;f++){
  float near=1e9,rho=.03,sunk=0.;
  vec3 e=vec3(0.),n=vec3(0.,1.,0.);
  for(int j=0;j<${P-1};j++){
   int a=f*${P}+j;
   vec3 A=rail[a].xyz,S=rail[a+1].xyz-A,d=at-A;
   float t=clamp(dot(d,S)/max(1e-6,dot(S,S)),0.,1.);
   d-=t*S;
   float l=dot(d,d);
   if(l<near){near=l;e=d;vec4 m=mix(press[a],press[a+1],t);n=m.xyz;sunk=m.w;rho=mix(rail[a].w,rail[a+1].w,t);}
  }
  if(near>radius*radius)continue;
  n=normalize(n+vec3(0.,1e-5,0.));
  float h=dot(e,n);
  vec3 side=e-h*n;
  float l=length(side),a=rho*.7,b=rho*1.6+sunk*2.4+.1*radius;
  float x=clamp((l-a)/(b-a),0.,1.),g=1.-x*x*(3.-2.*x),slope=-6.*x*(1.-x)/(b-a);
  float over=max(0.,h+rho)*(1.-smoothstep(.6*radius,.9*radius,h)),facing=dot(n,face);
  if(over>0.&&g>0.){
   push-=n*over*g;
   if(facing>0.)face=normalize(face*(1.-g)+(n*g+side/max(l,1e-5)*over*slope)*facing+face*1e-4);
   contact+=.95*g*smoothstep(0.,.1*radius,over);
  }
  // Light does not reach the pile right beside the metal, and less of it the closer the two lie.
  if(facing>-.2)contact+=.75*(1.-smoothstep(a,rho+.2*radius,l))*(1.-smoothstep(0.,.22*radius,-h-rho))*(1.-g*step(1e-5,over));
  // What was squeezed out gathers beside the metal.
  float rim=(l-b*1.1)/(b*.45);
  push+=n*.3*sunk*exp(-rim*rim)*smoothstep(-rho-sunk-.25*radius,-rho,h)*(1.-smoothstep(.3*radius,.6*radius,h));
 }
 if(axle.w>.001){
  vec3 e=at-plate.xyz;
  float h=dot(e,axle.xyz);
  if(h>0.){
   vec3 side=e-h*axle.xyz;
   float l=length(side),b=plate.w+.55*radius,x=clamp((l-plate.w)/(b-plate.w),0.,1.),g=(1.-x*x*(3.-2.*x))*axle.w;
   float over=h*(1.-smoothstep(1.1*radius,1.5*radius,h)),facing=dot(axle.xyz,face);
   push-=axle.xyz*over*g;
   if(facing>0.)face=normalize(face*(1.-g)+axle.xyz*g*facing+face*1e-4);
   contact+=.8*g*smoothstep(0.,.1*radius,over);
  }
 }
 vec3 mx=modelMatrix[0].xyz,my=modelMatrix[1].xyz,mz=modelMatrix[2].xyz;
 transformed+=vec3(dot(push,mx)/dot(mx,mx),dot(push,my)/dot(my,my),dot(push,mz)/dot(mz,mz));
 vNormal=normalize((viewMatrix*vec4(face,0.)).xyz);
}
`
const anchor='occlusion*=.36+.64*smoothstep('
const low=Math.min(...hull.filter(h=>h[4]==='hub').map(h=>h[1]-h[3]))
const out={},spot={}

export class Dents{
 constructor(){
  // The claw is one object, so its line and plate are shared by every doll's shader.
  this.rail={value:Array.from({length:N},()=>new T.Vector4())};this.plate={value:new T.Vector4()}
  this.known=new WeakMap()
 }
 // Adds the step to one doll's two materials (fabric and pile). Returns that doll's own uniforms.
 fit(p){
  const own={press:{value:Array.from({length:N},()=>new T.Vector4(0,1,0,0))},axle:{value:new T.Vector4(0,1,0,0)},dented:{value:0}}
  for(const part of [p.body,p.hair,p.veil]){
   const mat=part?.material,make=mat?.onBeforeCompile,key=mat?.customProgramCacheKey
   if(!mat)continue
   mat.customProgramCacheKey=()=>key.call(mat)+'-dent'
   mat.onBeforeCompile=(shader,renderer)=>{
    make.call(mat,shader,renderer)
    if(!shader.vertexShader.includes(anchor))return
    Object.assign(shader.uniforms,{rail:this.rail,plate:this.plate,...own})
    shader.vertexShader=head+shader.vertexShader.replace(anchor,body+anchor)
   }
   mat.needsUpdate=true
  }
  this.known.set(p,own)
  return own
 }
 update(board,items,dt){
  if(board.m.box)return
  const {claw:c,m}=board,s=m.scale,R=c.R,rail=this.rail.value
  for(let i=0;i<3;i++)for(let j=0;j<P;j++){
   const [x,y,r]=line[j];fingerPoint(c,m,i,x,y,out);rail[i*P+j].set(out.x,out.y,out.z,r*s)
  }
  headPoint(c,m,0,low,0,out);this.plate.value.set(out.x,out.y,out.z,.2*s)
  const keep=Math.exp(-dt*30)
  for(const p of items.values()){
   if(!p.u)continue
   const own=this.known.get(p)||this.fit(p),b=p.b,span=1.35*s+b.r
   // The pits that src/toys.js draws round the fingertips by coil power are replaced by the dents below.
   p.u.pressure.value=0
   const close=!b.out&&Math.abs(b.x-c.x)<span&&Math.abs(b.z-c.z)<span&&Math.abs(b.y-c.y-.3*s)<span
   if(!close){own.dented.value=0;own.axle.value.w=0;continue}
   // The doll may be drawn a little off its place in the solver (it settles into the pile); follow the drawing.
   const drop=p.group.position.y-b.y,list=own.press.value,was=own.dented.value>0?keep:0
   let any=false
   for(let n=0;n<N;n++){
    const q=rail[n],t=list[n]
    const hit=surface(b,q.x,q.y-drop,q.z,q.w+.16*s,spot)
    let nx,ny,nz,d=0
    if(hit){any=true;nx=spot.nx;ny=spot.ny;nz=spot.nz;d=Math.max(0,spot.depth-.16*s)}
    else{nx=q.x-b.x;ny=q.y-drop-b.y;nz=q.z-b.z;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l}
    t.set(nx+(t.x-nx)*was,ny+(t.y-ny)*was,nz+(t.z-nz)*was,d+(t.w-d)*was)
   }
   let on=0
   for(const x of board.contacts)if(x.toy===b&&x.part==='hub'&&x.normal.x*R[1]+x.normal.y*R[4]+x.normal.z*R[7]>.4)on=1
   const a=own.axle.value
   a.set(R[1],R[4],R[7],on+(a.w-on)*Math.exp(-dt*14))
   own.dented.value=any||a.w>.01?1:0
  }
 }
}
