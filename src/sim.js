// Cabinet frame: +X right, +Y up, +Z towards the player, floor at y=0. Fixed step 120 Hz.
// Lengths are sim units (u). m.unit is metres per u, so gravity is 9.81/m.unit u/s².
// Masses are relative to one standard plush (species factor 1 at scale 1); forces are mass·u/s².
import {proxies,NB,NS} from './proxies.js'
import {catalog,stock} from './catalog.js'
// Keep the same nominal stuffed volume across shapes, within the reach of each cabinet.
export const species=Object.fromEntries(Object.values(catalog).map(({k,name,grade,soft,mass})=>
 [k,[name,[0,1200,1400,1600,1800,2000][grade],soft,mass]]))
// The logbook: how many years each machine has stood on a shop floor, and how its owner has set it up.
//  volts   the voltage dial, against what a new coil is meant to run on; it sets the whole force of the claw
//  keep    share of that force the board keeps once the prize is off the pile ('holdpower')
//  strong  share of plays on which the board keeps all of it
//  speed   trolley speed (u/s)
// Age wears everything together (rig): the head swings wider, the coil pulls less, and no two plays pull alike. An owner
// can turn the dial up to make up for a tired coil, but not for the swing.
const book=[
 {years:7,volts:1,keep:.92,strong:.1,speed:1.65},
 {years:2,volts:1,keep:.77,strong:.08,speed:1.5},
 {years:6,volts:1.08,keep:.84,strong:.1,speed:1.6},
 {years:12,volts:1.27,keep:.95,strong:.16,speed:1.8},
 {years:4,volts:.95,keep:.52,strong:.06,speed:1.4},
 {years:9,volts:1.17,keep:.95,strong:.12,speed:2.05}
]
export const machines = stock.map(([name,cost,color,type,pool],id)=>{
 const mini=type==='mini',box=type==='box',tower=type==='tower'
 // 500원 소형: 내부 폭 50cm, 1,000원 대형: 내부 폭 78cm. 같은 4.36u 놀이판을 다른 축척으로 본다.
 const unit=mini?.115:.18,scale=mini?.67:tower?1.12:box?.78:1
 const g=9.81/unit,ref=box?1.06:scale**.68
 return {id,name,cost,color,type,pool,mini,box,tower,scale,unit,g,ref,weight:g*ref,
  wall:tower?.91:mini?.41:box?.43:.58,
  // Range of the holding voltage over plays, then the seconds the reel keeps paying out after the cable has gone slack.
  grip:grips(id),lag:[.015,.04,.04,.012,.02,.055][id],rig:rig(id,unit)}
})
function aged(id){return .06+.067*book[id].years}
function grips(id){const {keep}=book[id],spread=.08+.2*aged(id);return [keep*(1-spread),keep*(1+spread)]}
// Condition of the mechanics, from 0 (just serviced) to 1 (years on the floor). A tired machine has play in its
// gantry, a string that has lost its lay, a reel that jolts and a pulley that lets the head swing for longer.
function rig(id,unit){
 const {years,volts,strong,speed}=book[id],wear=aged(id),hand=id%2?1:-1,lerp=(a,b,t)=>a+(b-a)*t
 return {wear,years,volts,strong,speed,
  // Trolley: a newer board ramps its motors up and down, an old one just throws a relay, and that jerk starts the swing.
  ramp:lerp(5.5,16,wear),
  // Rubber stop under the trolley that the cap is wound up against: it steadies the head while it is all the way up.
  // It hardens and crumbles with the years, and then nothing holds the head but the string (1/s).
  buffer:lerp(7,0,Math.min(1,wear*1.6)),
  // Pull of the coil at this dial setting against a new one at its rating, and how much of it is lost while the head leans or rocks: the plunger cocks in its
  // worn bushing and drags. This is what ties the swing to the grip.
  coil:volts*lerp(1.03,.74,wear),bind:lerp(.04,.75,wear),
  // Free travel of the carriage on its belt, each way (u).
  play:lerp(.0006,.0046,wear)/unit,
  // Share of the swing lost per second in the pulley and the air; of the rocking of the head on its socket.
  // A small machine hangs a light head on the same pulley and lead, so the same friction takes more out of its swing.
  sway:lerp(.95,.55,wear)*.18/unit,rock:1.5,hinge:lerp(10,5,wear),
  // String: torsional stiffness (1/s² on the head's axial inertia, at one unit of free string) and loss (1/s), turns of
  // lay given up per unit paid out and per head weight of extra load (rad).
  twist:.34,spin:lerp(.8,.45,wear),lay:hand*lerp(.35,1.25,wear),unwind:hand*lerp(.5,1.5,wear),
  // A coiled lead that is pulled long tries to unwind: it turns the head as the head goes down and back as it comes up.
  curl:hand*lerp(.5,1.4,wear),trip:[.74,.48,.55,.6,.56,.53][id],
  // Curly power cord: pull as a share of the head's weight, and where its clip sits beside the pulley (claw units).
  cord:lerp(.02,.08,wear),clip:[.26*hand,-.12],
  // The string's eye is never dead centre over the head's weight: it sits this far off the axis (claw units), so the
  // head hangs a degree or two out of plumb and every jerk of the carriage twists it.
  eye:[lerp(.008,.05,wear)*Math.cos(id*2.4+1),lerp(.008,.05,wear)*Math.sin(id*2.4+1)],
  // Stretch of string and slack lever under the bare head (u), its ringing (damping ratio), reel acceleration (u/s²).
  stretch:lerp(.014,.036,wear)*.18/unit,ring:lerp(.32,.15,wear),reel:lerp(20,11,wear),halt:lerp(80,50,wear),
  // Solenoid and linkage: share of the rated pull while the plunger is still far out, moving mass and grease of
  // plunger and fingers (in units of one finger's rated force), how the fingers bounce off their stops, and how
  // far each finger has been bent or worn away from the other two (in closure).
  far:lerp(.7,.56,wear),inert:.02,grease:lerp(.07,.04,wear),eddy:lerp(.8,.6,wear),clack:lerp(.12,.3,wear),
  bent:[0,1,2].map(i=>lerp(.004,.045,wear)*Math.sin(id*1.7+i*2.3)),
  // What the operator set in the service menu: wait after the button ('down delay'), wait after the slack switch,
  // time for the coil to come up to full voltage ('claw time'), wait before the reel starts, pause at the top
  // ('top delay') and the share of the holding voltage that is kept from the top onwards ('holdpower 3').
  down:[.12,.1,.15,.08,.2,.12][id],pause:[.15,.1,.15,.05,.25,.12][id],shut:[.7,.8,.8,.6,.95,.75][id],
  dwell:[.15,.18,.15,.1,.25,.15][id],top:[.2,.15,.4,.1,.6,.25][id],third:[.85,.86,.8,.8,.82,.82][id],
  // Minimum top release stroke in full plunger travel. Allow less on boxes and oversized plush.
  relief:[.215,.26,.105,.205,.105,.22][id]}
}
export const actions=['집기','끌기','치기','후리기']
export const advice=['중앙을 맞추고 들어 올리세요. 이동 중에 놓으면 탑을 쌓을 수 있어요.','낮게 걸어 출구 쪽으로 당겨요. 바닥에 깔린 인형에 유리해요.','높은 곳에 걸린 인형을 출구 쪽으로 밀어 넘어뜨려요.','집게를 흔들어 멀리 날려요. 가벼운 인형일수록 잘 날아가요.']
export const W=2.18,D=1.69,gateX=-.93,gateZ=.46,goal={x:-1.56,z:1.08}
export const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
export const lerp=(a,b,t)=>a+(b-a)*t
export const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)}
export const money=n=>n.toLocaleString('ko-KR')+'원'
export const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const dist=(p,b)=>Math.hypot(p.x-b.x,p.z-b.z)
const inside=b=>b.x<gateX&&b.z>gateZ
export function prize(m,k,special=false){
 const [name,base]=species[k]
 const price=base*(m.mini?.5:m.tower?1.25:m.box?1.05:1)
 return {k,cost:m.cost,name:(special?'한정판 ':'')+name+(m.mini?' 키링':m.tower?' 점보':m.box?' 시크릿':''),
  price:Math.round(price*(special?2:1)/100)*100,special}
}
export const net=g=>g.cash+g.bag.reduce((a,b)=>a+b.price,0)-g.start
export const newGame=(cash,seed=Date.now()>>>0)=>({cash,start:cash,bag:[],seed,won:0,plays:0,boards:{},pos:{x:0,z:2.5}})
export const step=1/120

// ---------------------------------------------------------------- claw geometry
// Everything below is in claw units and multiplied by m.scale. The claw root is the level of the open
// fingertips; the cable socket is HEAD above it and the trolley pulley sits at y=TOP.
// The head is a free body on the end of the cable: c.x,c.y,c.z is its root and c.R (row-major 3x3,
// built from the quaternion c.q) turns head coordinates (u right, h up the axis, w front) into the cabinet frame.
export const TOP=4.02,REST=2.18,HEAD=1.36
export const firstFinger=-Math.PI/6-.21
export const pivotAngle=closed=>.098-.575*closed
// Contact spheres along one finger, in the finger's own plane: [x outwards, y from the pivot, radius, name].
export const pads=[[.368,-.77,.042,'tip'],[.392,-.69,.042,'pad'],[.413,-.56,.03,'shank'],[.398,-.416,.03,'elbow'],[.285,-.217,.028,'arm']]
// A box has edges that would slip between those spheres. Against a box every sphere may stand anywhere on the strip
// between its own place and the next one up (the last of them reaches to the root); it goes where the strip is deepest.
// The contact spring needs some travel; `skin` puts that travel outside the card, so the steel is not seen inside the box.
// The arms carry the head on the box's top edge and sink furthest, the tips only press.
const root=[.13,-.085,.028],stations=[0,.25,.5,.75],skin=[.04,.04,.06,.08,.08]
// Contact spheres of the head itself: [u, h, w, radius, name]. The hub is a small plate: a centre and a rim
// between the fingers, so the head can stand on a flat top and slides off a sloping one.
export const hull=[[0,.73,0,.115,'hub'],...[0,1,2].map(i=>{const a=i*Math.PI*2/3+firstFinger+Math.PI/3;return [.11*Math.cos(a),.72,-.11*Math.sin(a),.105,'hub']}),
 [0,.9,0,.18,'body'],[0,1.13,0,.18,'body'],[0,1.32,0,.08,'cap']]
// Centre of gravity above the root and the radii of gyration across and about the axis.
const CG=.88,GT=.47,GA=.24
// Lug of the power cord on the rim of the cap: radius from the axis and height, in the head's frame. It sits on
// the side that faces the cord's clip on the carriage when the head hangs untwisted (lug() below).
export const LUG=[.17,1.3]
export const lug=m=>{const [x,z]=m.rig.clip,l=Math.hypot(x,z);return [LUG[0]*x/l,LUG[1],LUG[0]*z/l]}
const tau=Math.PI*2,upright=new Float64Array([1,0,0,0,1,0,0,0,1])
function tilt(c,s,u,h,w,o){
 const R=c.R||upright
 o.x=c.x+s*(R[0]*u+R[1]*h+R[2]*w);o.y=c.y+s*(R[3]*u+R[4]*h+R[5]*w);o.z=c.z+s*(R[6]*u+R[7]*h+R[8]*w)
 return o
}
function frame(c){
 const q=c.q,x=q[0],y=q[1],z=q[2],w=q[3],R=c.R
 R[0]=1-2*(y*y+z*z);R[1]=2*(x*y-z*w);R[2]=2*(x*z+y*w)
 R[3]=2*(x*y+z*w);R[4]=1-2*(x*x+z*z);R[5]=2*(y*z-x*w)
 R[6]=2*(x*z-y*w);R[7]=2*(y*z+x*w);R[8]=1-2*(x*x+y*y)
}
// World position of a point on the head: u,h,w in claw units.
export function headPoint(c,m,u,h,w,o={}){return tilt(c,m.scale,u,h,w,o)}
// World position of a point given in finger i's plane. The renderer and the solver both call this.
export function fingerPoint(c,m,i,x=.386,y=-.707,o={}){
 const a=pivotAngle(c.f?c.f[i]:c.closed),yaw=i*tau/3+firstFinger
 const rc=.152+x*Math.cos(a)-y*Math.sin(a),h=.657+x*Math.sin(a)+y*Math.cos(a)
 return tilt(c,m.scale,rc*Math.cos(yaw),h,-rc*Math.sin(yaw),o)
}
// Where that point moves per unit of finger closure (used for the hinge torque of every contact).
const still={x:0,y:0,z:0,R:null}
function fingerSweep(c,m,i,x,y,o){
 const a=pivotAngle(c.f[i]),yaw=i*tau/3+firstFinger,k=-.575
 const rc=k*(-x*Math.sin(a)-y*Math.cos(a)),h=k*(x*Math.cos(a)-y*Math.sin(a))
 still.R=c.R
 return tilt(still,m.scale,rc*Math.cos(yaw),h,-rc*Math.sin(yaw),o)
}

// ---------------------------------------------------------------- prize shape
// The solver's doll is the same box the renderer draws: the normalised mesh (-1..1) scaled by
// (X,Y,Z) and turned by the YXZ Euler angles rx,ry,rz. src/toys.js applies exactly these factors.
function dress(b,m){
 if(m.box){b.X=b.Y=b.Z=b.r;b.p=null}
 else{
  const p=b.p=proxies[b.k]
  b.X=b.r;b.Y=b.b;b.Z=b.r*p.depth
 }
 b.R=new Float64Array(9);b.I=.4*b.mass*(b.X*b.X+b.Y*b.Y+b.Z*b.Z)/3
 b.wx=b.wy=b.wz=0;b.fx=b.fy=b.fz=b.tx=b.ty=b.tz=0;b.rest=0;b.grip=0;b.fingers=0;b.press=0;b.calm=0;b.asleep=false;b.touch=0
 orient(b,m)
 return b
}
function orient(b,m){
 const cx=Math.cos(b.rx),sx=Math.sin(b.rx),cy=Math.cos(b.ry),sy=Math.sin(b.ry),cz=Math.cos(b.rz),sz=Math.sin(b.rz),R=b.R
 R[0]=cy*cz+sy*sx*sz;R[1]=-cy*sz+sy*sx*cz;R[2]=sy*cx
 R[3]=cx*sz;R[4]=cx*cz;R[5]=-sx
 R[6]=-sy*cz+cy*sx*sz;R[7]=sy*sz+cy*sx*cz;R[8]=cy*cx
 // Extents of the turned doll: a soft toy sits between its ellipsoid and its bounding box.
 const ext=(a,c,d)=>{const e=Math.hypot(b.X*a,b.Y*c,b.Z*d),q=b.X*Math.abs(a)+b.Y*Math.abs(c)+b.Z*Math.abs(d);return e+(m.box?1:.15)*(q-e)}
 b.eb=ext(R[3],R[4],R[5])
 b.er=m.box?b.r:Math.sqrt(ext(R[0],R[1],R[2])*ext(R[6],R[7],R[8]))
 // Centre of gravity from the stuffed volume, carried round with the doll.
 if(b.p){const c=b.p.com,x=c[0]*b.X,y=c[1]*b.Y,z=c[2]*b.Z;b.gx=R[0]*x+R[1]*y+R[2]*z;b.gy=R[3]*x+R[4]*y+R[5]*z;b.gz=R[6]*x+R[7]*y+R[8]*z}
 else b.gx=b.gy=b.gz=0
}
function spin(b,dt){
 const c1=Math.cos(b.rx/2),c2=Math.cos(b.ry/2),c3=Math.cos(b.rz/2),s1=Math.sin(b.rx/2),s2=Math.sin(b.ry/2),s3=Math.sin(b.rz/2)
 let x=s1*c2*c3+c1*s2*s3,y=c1*s2*c3-s1*c2*s3,z=c1*c2*s3-s1*s2*c3,w=c1*c2*c3+s1*s2*s3
 const h=dt/2,{wx,wy,wz}=b
 const nx=x+h*(wx*w+wy*z-wz*y),ny=y+h*(wy*w+wz*x-wx*z),nz=z+h*(wz*w+wx*y-wy*x),nw=w-h*(wx*x+wy*y+wz*z)
 const l=Math.hypot(nx,ny,nz,nw);x=nx/l;y=ny/l;z=nz/l;w=nw/l
 const m23=2*(y*z-x*w)
 b.rx=Math.asin(-clamp(m23,-1,1))
 if(Math.abs(m23)<.9999999){b.ry=Math.atan2(2*(x*z+y*w),1-2*(x*x+y*y));b.rz=Math.atan2(2*(x*y+z*w),1-2*(x*x+z*z))}
 else{b.ry=Math.atan2(-2*(x*z-y*w),1-2*(y*y+z*z));b.rz=0}
}
const hit={depth:0,nx:0,ny:0,nz:0},ring=new Float64Array(NB)
// Sphere (world centre, radius) against one prize. Fills `hit` with the depth and the prize's outward normal.
// A doll is the silhouette of its mesh at the sphere's bearing: the radial map gives one outline from
// the bottom pole to the top pole and the sphere is measured against that outline in real lengths.
function probe(b,px,py,pz,rad){
 const dx=px-b.x,dy=py-b.y,dz=pz-b.z,R=b.R
 const reach=Math.max(b.X,b.Y,b.Z)*1.25+rad
 if(dx*dx+dy*dy+dz*dz>reach*reach)return false
 const lx=R[0]*dx+R[3]*dy+R[6]*dz,ly=R[1]*dx+R[4]*dy+R[7]*dz,lz=R[2]*dx+R[5]*dy+R[8]*dz
 let gx,gy,gz,gap
 if(!b.p){
  const qx=clamp(lx,-b.X,b.X),qy=clamp(ly,-b.Y,b.Y),qz=clamp(lz,-b.Z,b.Z)
  gx=lx-qx;gy=ly-qy;gz=lz-qz;gap=Math.hypot(gx,gy,gz)
  if(gap<1e-9){
   const ex=b.X-Math.abs(lx),ey=b.Y-Math.abs(ly),ez=b.Z-Math.abs(lz)
   gx=gy=gz=0
   if(ex<ey&&ex<ez){gx=Math.sign(lx)||1;gap=-ex}else if(ey<ez){gy=Math.sign(ly)||1;gap=-ey}else{gz=Math.sign(lz)||1;gap=-ez}
  }else{gx/=gap;gy/=gap;gz/=gap}
 }else{
  if(Math.abs(ly)>b.Y+rad)return false
  const pr=Math.hypot(lx,lz),th=Math.atan2(lz/b.Z,lx/b.X),sr=Math.hypot(b.X*Math.cos(th),b.Z*Math.sin(th))
  if(pr>1.25*sr+rad)return false
  const a=(th+Math.PI)/tau*NS-.5,i0=Math.floor(a),fa=a-i0,map=b.p.map,hb=b.Y/NB
  let lo=-1,hi=-1
  for(let k=0;k<NB;k++){
   const v=ring[k]=lerp(map[k*NS+(i0+NS)%NS],map[k*NS+(i0+1)%NS],fa)*sr
   if(v>.03*sr){if(lo<0)lo=k;hi=k}
  }
  if(lo<0)return false
  let best=1e9,qr=0,qy=0,r0=0,y0=((lo+.5)/NB*2-1)*b.Y-hb,rin=0
  const bottom=y0,top=((hi+.5)/NB*2-1)*b.Y+hb
  for(let k=lo;k<=hi+1;k++){
   const r1=k>hi?0:ring[k],y1=k>hi?top:((k+.5)/NB*2-1)*b.Y
   const er=r1-r0,ey=y1-y0,t=clamp(((pr-r0)*er+(ly-y0)*ey)/(er*er+ey*ey),0,1)
   const cr=r0+er*t,cy=y0+ey*t,d2=(pr-cr)*(pr-cr)+(ly-cy)*(ly-cy)
   if(d2<best){best=d2;qr=cr;qy=cy}
   if(ly>=y0&&ly<=y1)rin=r0+er*(ly-y0)/ey
   r0=r1;y0=y1
  }
  const d=Math.sqrt(best),within=ly>bottom&&ly<top&&pr<rin
  gap=within?-d:d
  if(gap>=rad)return false
  let nr=pr-qr,ny=ly-qy
  if(d<1e-7){nr=1;ny=0}else{nr/=d;ny/=d}
  if(within){nr=-nr;ny=-ny}
  if(pr>1e-7){gx=nr*lx/pr;gz=nr*lz/pr;gy=ny}else{gx=gz=0;gy=ny||1}
  const l=Math.hypot(gx,gy,gz)||1;gx/=l;gy/=l;gz/=l
 }
 if(gap>=rad)return false
 hit.depth=Math.min(rad-gap,.6*Math.min(b.X,b.Z))
 hit.nx=R[0]*gx+R[1]*gy+R[2]*gz;hit.ny=R[3]*gx+R[4]*gy+R[5]*gz;hit.nz=R[6]*gx+R[7]*gy+R[8]*gz
 return true
}
// The same question for the renderer: how far a sphere at x,y,z overlaps a prize, and the prize's outward normal there.
export function surface(b,x,y,z,rad,o={}){
 if(!probe(b,x,y,z,rad))return null
 o.depth=hit.depth;o.nx=hit.nx;o.ny=hit.ny;o.nz=hit.nz
 return o
}
// Converts a cabinet-frame point to the prize mesh's normalised box (the coordinates of the GLB after
// centring and scaling to -1..1). Doll-side shaders can use it to place seams, dents or stitches.
export function toLocal(b,p,o={}){
 const dx=p.x-b.x,dy=p.y-b.y,dz=p.z-b.z,R=b.R
 o.x=(R[0]*dx+R[3]*dy+R[6]*dz)/b.X;o.y=(R[1]*dx+R[4]*dy+R[7]*dz)/b.Y;o.z=(R[2]*dx+R[5]*dy+R[8]*dz)/b.Z
 return o
}

const idle={x:.08,z:.02}
// Radius swept by the open fingers, per unit of claw scale.
const SPAN=.655
// Full tilt, for shoving and swinging. Steering, carrying and going home use the machine's own speed and ramp.
const SPEED=1.7,ACCEL=12,DOWN=1.5,UP=1.6
export class Board {
 constructor(m,seed,stored,emit=()=>{},refills=stored?.refills??0){
  this.seed=seed;this.refills=refills
  this.m=m;this.emit=emit;this.random=rng(seed+m.id*3512+Math.imul(refills,0x9e3779b1))
  this.h=REST;this.phase='aim';this.t=0;this.held=null;this.mode=0
  this.rest=TOP-REST-HEAD*m.scale
  // A caught prize is wound up as far as the reel allows so it rides above the pile.
  this.high=TOP-HEAD*m.scale-Math.min(REST+.3,TOP-HEAD*m.scale-.1)
  this.reach=TOP-HEAD*m.scale+.3;this.M=2.6*m.ref;this.lug=lug(m)
  // Limit switches stop the carriage where the open fingers still clear the glass, so the prizes that lie against
  // a pane can only be taken off centre. The claw lets go as far into the chute corner as those switches allow.
  this.lim={x:W-SPAN*m.scale-.03,z:D-SPAN*m.scale-.03}
  this.exit={x:Math.max(goal.x,-this.lim.x),z:Math.min(goal.z,this.lim.z)}
  this.claw={x:idle.x,y:REST,z:idle.z,cx:idle.x,cz:idle.z,mx:idle.x,mz:idle.z,px:0,pz:0,pvx:0,pvz:0,jx:0,jz:0,cv:0,vx:0,vz:0,len:this.rest,wind:0,load:1,
   q:new Float64Array([0,0,0,1]),R:new Float64Array(upright),ux:0,uy:0,uz:0,wx:0,wy:0,wz:0,
   ax:0,az:0,lean:0,angle:0,sx:idle.x,sy:TOP-this.rest,sz:idle.z,slack:0,tension:1,closed:0,f:[0,0,0],power:0}
  this.head={fx:0,fy:0,fz:0,tx:0,ty:0,tz:0}
  this.toys=[];this.target=null;this.time=0;this.turn=0;this.wins=[]
  this.stop=1;this.coil=0;this.cock=0;this.pull=m.rig.coil;this.contacts=[];this.onContact=null
  // One slot per contact sphere: three fingers of pads, then the head's own hull.
  const P3=pads.length*3
  this.slots=Array.from({length:P3+hull.length},(_,n)=>({toy:null,ax:0,ay:0,az:0,set:0,age:0,
   info:{finger:n<P3?Math.floor(n/pads.length):3,part:n<P3?pads[n%pads.length][3]:hull[n-P3][4],toy:null,point:{x:0,y:0,z:0},normal:{x:0,y:0,z:0},depth:0,radius:0,force:0,slip:false,age:0}}))
  this.load=[0,0,0];this.stiff=[0,0,0]
  if(stored?.toys?.every(t=>m.pool.includes(t.k))){
   this.turn=stored.turn
   for(const t of stored.toys){const b=dress({...t,vx:0,vy:0,vz:0,impact:0,load:0},m);b.asleep=stored.v===2;this.toys.push(b)}
   // Saves from before the contact solver sit a little high: let them find the floor once.
   if(stored.v!==2)for(let n=0;n<200;n++)this.physics(step,true)
  }else this.fill()
  this.reroll(seed);this.park()
  this.topped=false;this.eased=0;this.rested=0
  // The last player has only just left: the head is still turning slowly on its string.
  // The first draws of this generator follow the seed too closely to pick a direction with.
  // A head that has hung idle faces where its lead and its off-centre eye leave it, not square to the cabinet:
  // let it find that place before the first coin, so the first move does not start a slow swing round to it.
  {const g=m.rig,keep=[g.spin,g.sway,g.rock],c=this.claw;g.spin=2.6;g.sway=4;g.rock=6
   for(let i=0;i<1400;i++)this.hang(step/2,0)
   ;[g.spin,g.sway,g.rock]=keep;c.wx=c.wy=c.wz=0;c.ux=c.uy=c.uz=0;c.angle=0}
  {const r=rng(seed*7+m.id*131+5);r();r();const turn=(r()<.5?-1:1)*(.55+.45*r());this.claw.wy=turn*lerp(.5,1.2,m.rig.wear)}
 }
 reroll(seed){this.random=rng((seed^((this.m.id+1)*789337)) + Math.imul(this.turn+1,7622243))}
 restock(){
  if(this.phase!=='aim')return null
  const next=new Board(this.m,this.seed,null,this.emit,this.refills+1)
  // Only the pile changes. A refill never resets or consumes a paid turn.
  next.turn=this.turn
  next.reroll(this.seed)
  return next
 }
 serialize(){return {v:2,turn:this.turn,refills:this.refills,toys:this.toys.filter(t=>!t.out).map(({k,x,y,z,rx,ry,rz,r,b,soft,mass,special})=>({k,x,y,z,rx,ry,rz,r,b,soft,mass,special}))}}
 spawn(k,x,y,z,top=false){
  const {random:r,m}=this
  const p=proxies[k]
  const width=m.box?1:clamp((1.14/(p.height*p.depth))**(1/3),.83,1.14)
  const rad=(m.box?.387:.419*width)*m.scale*(.94+.10*r())
  const body=m.box?rad:rad*p.height
  this.toys.push(dress({k,r:rad,b:body,x,y,z,rx:m.box?0:-.05-r()*(top?.6:1.06),ry:(r()-.5)*(m.box?.21:1.85),rz:(r()-.5)*(m.box?.04:1.03),vx:0,vy:0,vz:0,impact:0,load:0,
   soft:m.box?.025:species[k][2],mass:m.box?1.06:species[k][3]*m.scale**.68,special:r()<.092},m))
 }
 fill(){
  const {m,random:r}=this
  const nx=m.mini?7:m.box?6:m.tower?4:5,nz=m.mini?5:m.box?4:m.tower?3:4
  let i=0
  for(let j=0;j<nz;j++)for(let l=0;l<nx;l++){
   let x=(l+.5)*2*W/nx-W+(r()-.5)*.16,z=(j+.5)*2*D/nz-D+(r()-.5)*.13
   if(x<gateX+.24&&z>gateZ-.26)continue
   this.spawn(m.pool[i++%m.pool.length],x,.57+r()*.18,z)
  }
  let tops=m.box?4:m.tower?5:m.mini?11:7
  for(let j=0;j<tops;j++){
   let x=j===0?.09:j===1?-.66:j===2?1.03:(r()-.5)*3.55
   let z=j===0?.01:j===1?.84:j===2?-.45:-.29+(r()-.55)*1.9
   this.spawn(m.pool[j%m.pool.length],x,1.51+j*.09,z,true)
   // The top prize faces the player, but it lies on the others the way it fell: askew, not sat upright.
   if(j===0){const side=r()<.5?-1:1;Object.assign(this.toys.at(-1),{rx:m.box?0:-.24,ry:m.box?-.12:(r()-.5)*.8,rz:m.box?0:side*(.24+.2*r())});orient(this.toys.at(-1),m)}
  }
  for(let n=0;n<300;n++)this.physics(step,true)
  // Lean the top row off the side panes onto the neighbours carrying the weight.
  if(!m.box)for(const b of this.toys){
   if(b.y>b.b*1.8&&Math.abs(b.x)>W-b.r*1.5){
    const side=Math.sign(b.x)
    b.ry=clamp(.45*b.ry-.63*side,-.77,.77)
    b.rz=.38*b.rz+.35*side
    orient(b,m)
   }
  }
  for(let n=0;n<120;n++)this.physics(step,true)
  // Nothing may stand in the travel height of the claw: a prize that ended up on a third layer is set down
  // again in a hollow, and taken out if there is none.
  const cap=REST-(m.tower?.2:.13),top=(x,z)=>Math.max(0,...this.toys.map(b=>Math.hypot(b.x-x,b.z-z)<b.er*1.6?b.y+b.eb:0))
  for(let round=0;round<4;round++){
   const high=this.toys.filter(b=>b.y+b.eb>cap)
   if(!high.length)break
   for(const b of high){
    let best=9,bx=b.x,bz=b.z
    b.y=-9
    for(let n=0;n<32;n++){
     const x=(r()*2-1)*(W-b.er),z=(r()*2-1)*(D-b.er)
     if(x<gateX+b.er+.2&&z>gateZ-b.er-.2)continue
     const h=top(x,z)
     if(h<best){best=h;bx=x;bz=z}
    }
    if(round===3||best+b.eb*1.8>cap&&best>.1){b.out=true;continue}
    b.x=bx;b.z=bz;b.y=best+b.eb+.05;b.vx=b.vy=b.vz=0;b.asleep=false;b.calm=0
   }
   this.toys=this.toys.filter(b=>!b.out)
   for(let n=0;n<180;n++)this.physics(step,true)
  }
  for(const b of this.toys){b.vx=b.vy=b.vz=b.wx=b.wy=b.wz=0;b.asleep=true}
  const first=this.pick(idle,2)
  // The last player left the claw near the top prize, but never dead centre over it.
  if(first){
   // Park near the middle even when the deepest stack pushes the first prize up against a pane.
   const c=this.claw,l=this.lim,far=Math.abs(first.z)>.28||Math.abs(first.x)>.48
   const jitter=r(),a=far?Math.atan2(-first.z,-first.x)+(jitter-.5)*.55:jitter*tau
   const d=((far?.28:.08)+.14*r())*first.r
   c.cx=c.mx=clamp(first.x+d*Math.cos(a),-l.x,l.x);c.cz=c.mz=clamp(first.z+d*Math.sin(a),-l.z,l.z)
  }
 }
 pick(p=this.claw,max=.98){
  let best=-Infinity,a=null
  for(const b of this.toys){
   const d=dist(p,b)
   if(b.out||d>b.r*max)continue
   const score=b.y+b.b*Math.sqrt(Math.max(0,1-(d/b.r)**2))-d*.5
   if(score>best){a=b;best=score}
  }
  return a
 }
 // Test and tooling hook: put a prize somewhere in a given attitude.
 place(b,pose){Object.assign(b,pose);orient(b,this.m);return b}
 aim(x,z){const l=this.lim;this.target={x:clamp(x,-l.x,l.x),z:clamp(z,-l.z,l.z)}}
 // Trolley on its rails: a speed command that the motors follow with a finite acceleration.
 drive(tx,tz,dt,accel=ACCEL){
  const c=this.claw,l=this.lim
  // Limit switches sit one braking distance short of the end of the rail.
  if(tx&&l.x-Math.sign(tx)*c.mx<=c.vx*c.vx/(2*accel)+1e-4)tx=0
  if(tz&&l.z-Math.sign(tz)*c.mz<=c.vz*c.vz/(2*accel)+1e-4)tz=0
  const ex=tx-c.vx,ez=tz-c.vz,e=Math.hypot(ex,ez),k=e>accel*dt?accel*dt/e:1,ox=c.vx,oz=c.vz
  c.vx+=ex*k;c.vz+=ez*k
  let x=c.mx+c.vx*dt,z=c.mz+c.vz*dt
  if(x<-l.x||x>l.x){x=clamp(x,-l.x,l.x);c.vx=0}
  if(z<-l.z||z>l.z){z=clamp(z,-l.z,l.z);c.vz=0}
  // c.mx,c.mz is where the belt holds the carriage; c.cx,c.cz is the pulley, which rides within the play (hang()).
  c.jx=(c.vx-ox)/dt;c.jz=(c.vz-oz)/dt
  c.mx=x;c.mz=z;c.cx=x+c.px;c.cz=z+c.pz
 }
 moving(dx,dz,dt,speed=this.m.rig.speed){
  const c=this.claw,ramp=this.m.rig.ramp
  if(dx||dz){this.target=null;this.drive(dx*speed,dz*speed,dt,ramp)}
  else if(this.target){
   const ex=this.target.x-c.mx,ez=this.target.z-c.mz,d=Math.hypot(ex,ez)
   if(d<.012&&Math.hypot(c.vx,c.vz)<.25){c.mx=this.target.x;c.mz=this.target.z;c.vx=c.vz=0;this.target=null}
   else{const v=Math.min(speed,Math.sqrt(2*ramp*.55*d)+.05);this.drive(ex/d*v,ez/d*v,dt,ramp)}
  }else this.drive(0,0,dt,ramp)
 }
 enter(phase){
  this.phase=phase;this.t=0;this.start={...this.claw};this.homed=0;this.arrived=0
  this.emit(phase,this)
 }
 drop(mode,seed){
  if(this.phase!=='aim')return false
  this.reroll(seed);this.turn++;this.wins=[];this.mode=mode;this.miss='';this.manual=false;this.caught=false
  for(const slot of this.slots){if(slot.toy)this.onContact?.(slot.info,false);slot.toy=null}
  const setting=this.random(),boost=this.m.rig.strong
  this.strong=setting<boost
  // Separate the strong and two ordinary grab profiles. The draw chooses the
  // linkage travel, never whether a prize falls. Other techniques keep their timing.
  this.backoff=mode===0&&setting>=boost&&setting<boost+.7
  this.apex=null
  // Coil voltage for this play: every play grabs firmly, only some keep that force on the way up.
  this.hold=this.strong?Math.max(.86,this.m.grip[1])+.2*this.random():lerp(this.m.grip[0],this.m.grip[1],this.random())
  // The slack switch stops the reel a moment after the cable goes light. Now and then its lever sticks, more often on a
  // worn machine, and the reel runs on: that is the play where the head lies down beside the prize.
  this.lag=this.random()<lerp(.08,.2,this.m.rig.wear)?lerp(.14,.26,this.random()):this.m.lag
  this.enter('seek')
  return true
 }
 release(){
  if(!this.held||!['lift','carry'].includes(this.phase))return false
  this.manual=true;this.free('직접 놓았어요');this.target=null;this.enter('home');return true
 }
 free(msg,open=true){
  if(open)this.coil=0
  if(this.held){
   this.held=null;this.miss=msg
   if(msg)this.emit('loose',this)
  }
 }
 touch(){
  const c=this.claw,t=this.pick(c,this.mode?1.65:1.11)
  this.hit=t;this.offset=t?dist(c,t)/t.r:2
  const p=t||c,dx=goal.x-p.x,dz=goal.z-p.z,d=Math.hypot(dx,dz)||1
  this.dir={x:dx/d,z:dz/d};this.landed=0;this.struck=false;this.pump=0;this.topped=false;this.eased=0;this.rested=0
  this.enter('lower')
 }
 // Hang the head straight under the trolley, at rest.
 park(){
  const c=this.claw,s=this.m.scale
  c.q[0]=c.q[1]=c.q[2]=0;c.q[3]=1;frame(c)
  c.px=c.pz=c.pvx=c.pvz=0;c.cx=c.mx;c.cz=c.mz
  c.x=c.cx;c.z=c.cz;c.y=TOP-c.len-HEAD*s-this.m.rig.stretch
  c.ux=c.vx;c.uz=c.vz;c.uy=0;c.wx=c.wy=c.wz=0;c.angle=0;c.load=1
  c.sx=c.cx;c.sy=TOP-c.len;c.sz=c.cz;c.slack=0;c.tension=1;c.ax=c.az=c.lean=0
  this.slack=false
 }
 // The head as a free body: its weight, whatever the prizes, floor and glass pushed back with this step
 // (this.head, from squeeze), the string it hangs on, the curly power cord beside it and the carriage above.
 hang(dt,wind){
  const c=this.claw,m=this.m,s=m.scale,M=this.M,R=c.R,F=this.head,g=m.rig
  const It=M*GT*GT*s*s,Ia=M*GA*GA*s*s,gap=1/Ia-1/It
  // Winch: the motor follows the command with a finite acceleration.
  // When the slack switch opens the board shorts the motor, which stops the drum far quicker than it was started.
  const brake=wind===0&&c.wind>0?g.halt:g.reel
  c.wind+=clamp(wind-c.wind,-brake*dt,brake*dt)
  const before=c.len
  c.len=clamp(c.len+c.wind*dt,this.high,this.reach)
  if(c.len===before)c.wind=0
  const reel=(c.len-before)/dt
  let ax=R[1],ay=R[4],az=R[7]
  let gx=c.x+ax*CG*s,gy=c.y+ay*CG*s,gz=c.z+az*CG*s
  // String in torsion. It is a soft spring that gets softer as more of it hangs free, and its rest angle moves:
  // laid strands give up twist as they come off the reel and as the load on them grows, so the head turns on the
  // way down, turns again when it takes a prize and swings back when the prize lets go.
  let roll=c.wx*ax+c.wy*ay+c.wz*az
  c.load+=(Math.min(3,c.tension)-c.load)*Math.min(1,dt/.3)
  const free=c.len+.35,ref=g.lay*(c.len-this.rest)+g.unwind*(c.load-1)
  // Past about half a turn the lead starts to wind round the string and stops the head turning further.
  const turn=c.angle-ref,twist=-Ia*(g.twist/free*turn+.64*turn*turn*turn+g.spin*roll-g.curl*Math.tanh(c.len-this.rest))
  let tx=F.tx+twist*ax,ty=F.ty+twist*ay,tz=F.tz+twist*az,fx=F.fx,fy=F.fy,fz=F.fz
  // Power cord: a nearly constant pull from its clip beside the pulley to the lug on the rim of the cap. It leans the
  // head a touch, gives it a side it likes to face, and turns every swing of the head into a twist.
  {
   const [u0,,w0]=this.lug,lu=u0*s,lw=w0*s,lh=(LUG[1]-CG)*s,lx=R[0]*lu+R[1]*lh+R[2]*lw,ly=R[3]*lu+R[4]*lh+R[5]*lw,lz=R[6]*lu+R[7]*lh+R[8]*lw
   const ex=c.cx+g.clip[0]*s-gx-lx,ey=TOP-.04-gy-ly,ez=c.cz+g.clip[1]*s-gz-lz,el=Math.hypot(ex,ey,ez)||1
   const T=M*m.g*g.cord*(.7+.3*Math.min(2.5,el/(this.rest+.3))),cx=T*ex/el,cy=T*ey/el,cz=T*ez/el
   fx+=cx;fy+=cy;fz+=cz
   tx+=ly*cz-lz*cy;ty+=lz*cx-lx*cz;tz+=lx*cy-ly*cx
   if(this.trace){const t=this.trace;t.string+=twist/Ia*dt;t.cord+=((ly*cz-lz*cy)*ax+(lz*cx-lx*cz)*ay+(lx*cy-ly*cx)*az)/Ia*dt;t.touch+=(F.tx*ax+F.ty*ay+F.tz*az)/Ia*dt}
  }
  const along=(tx*ax+ty*ay+tz*az)*gap
  c.wx+=(tx/It+along*ax)*dt;c.wy+=(ty/It+along*ay)*dt;c.wz+=(tz/It+along*az)*dt
  c.ux+=fx/M*dt;c.uy+=(fy/M-m.g)*dt;c.uz+=fz/M*dt
  // Carriage inside the play of its belt: the belt drags it along only at the ends of that play, so it hangs back
  // when the motor starts, coasts on when it stops, and is tugged about by the swinging head in between.
  const Mc=1.6*M,lash=g.play
  c.pvx-=c.jx*dt;c.pvz-=c.jz*dt
  // Losses in the pulley and the air, and in the socket the head rocks on.
  const px=c.vx+c.pvx,pz=c.vz+c.pvz,air=1-(g.sway+g.buffer*clamp(1-(c.len-this.rest)/.12,0,1))*dt,rock=1-g.rock*dt
  c.ux=px+(c.ux-px)*air;c.uz=pz+(c.uz-pz)*air
  roll=c.wx*ax+c.wy*ay+c.wz*az
  c.wx=roll*ax+(c.wx-roll*ax)*rock;c.wy=roll*ay+(c.wy-roll*ay)*rock;c.wz=roll*az+(c.wz-roll*az)*rock
  // String and slack lever: a stiff spring that can only pull, between the pulley and the socket on the cap.
  const k=(HEAD-CG)*s,eu=g.eye[0]*s,ew=g.eye[1]*s
  let rx=ax*k+R[0]*eu+R[2]*ew,ry=ay*k+R[3]*eu+R[5]*ew,rz=az*k+R[6]*eu+R[8]*ew
  const dx=gx+rx-c.cx,dy=gy+ry-TOP,dz=gz+rz-c.cz,d=Math.hypot(dx,dy,dz)||1e-9
  const nx=dx/d,ny=dy/d,nz=dz/d,over=d-c.len
  const sx=c.ux+c.wy*rz-c.wz*ry-px,sy=c.uy+c.wz*rx-c.wx*rz,sz=c.uz+c.wx*ry-c.wy*rx-pz
  const rate=sx*nx+sy*ny+sz*nz-reel
  let pull=0
  if(over+rate*dt>0){
   const qx=ry*nz-rz*ny,qy=rz*nx-rx*nz,qz=rx*ny-ry*nx,qa=(qx*ax+qy*ay+qz*az)*gap
   const ix=qx/It+qa*ax,iy=qy/It+qa*ay,iz=qz/It+qa*az
   const loose=Math.abs(c.px)<lash&&Math.abs(c.pz)<lash?(nx*nx+nz*nz)/Mc:0
   const ks=M*m.g/g.stretch,h=ks*dt+2*g.ring*Math.sqrt(ks*M)
   pull=Math.max(0,dt*(ks*over+h*rate)/(1+dt*(1/M+qx*ix+qy*iy+qz*iz+loose)*h))
   c.ux-=pull*nx/M;c.uy-=pull*ny/M;c.uz-=pull*nz/M
   c.wx-=pull*ix;c.wy-=pull*iy;c.wz-=pull*iz
   if(this.trace)this.trace.eye-=pull*(ix*ax+iy*ay+iz*az)
   c.pvx+=pull*nx/Mc;c.pvz+=pull*nz/Mc
  }
  c.tension=pull/dt/(M*m.g)
  // The wire leaves the cap through a ferrule and will not kink there while it is taut: the head swings with the wire
  // but cannot go on nodding against it. Wire rope only stays straight for a few centimetres, so this holds the head
  // when it is reeled up short and much less at the end of a long drop. A worn ferrule holds less, a slack wire nothing.
  if(pull>0){
   const vx=c.ux+c.wy*rz-c.wz*ry-c.vx-c.pvx,vy=c.uy+c.wz*rx-c.wx*rz,vz=c.uz+c.wx*ry-c.wy*rx-c.vz-c.pvz
   const ox=c.wx-(ny*vz-nz*vy)/d,oy=c.wy-(nz*vx-nx*vz)/d,oz=c.wz-(nx*vy-ny*vx)/d,on=ox*ax+oy*ay+oz*az
   const stiff=g.hinge*Math.min(1,this.rest/c.len),hold=Math.min(1,c.tension)*stiff*dt/(1+stiff*dt)
   c.wx-=(ox-on*ax)*hold;c.wy-=(oy-on*ay)*hold;c.wz-=(oz-on*az)*hold
  }
  // Rollers on the rail: dry friction on the carriage, and a dull knock where the play runs out.
  {
   const v=Math.hypot(c.pvx,c.pvz),drag=.06*m.g*dt
   if(v<=drag)c.pvx=c.pvz=0;else{c.pvx*=1-drag/v;c.pvz*=1-drag/v}
   c.px+=c.pvx*dt;c.pz+=c.pvz*dt
   if(Math.abs(c.px)>lash){c.px=Math.sign(c.px)*lash;if(c.px*c.pvx>0){this.knock=Math.max(this.knock||0,Math.abs(c.pvx));c.pvx*=-.2}}
   if(Math.abs(c.pz)>lash){c.pz=Math.sign(c.pz)*lash;if(c.pz*c.pvz>0){this.knock=Math.max(this.knock||0,Math.abs(c.pvz));c.pvz*=-.2}}
   c.cx=c.mx+c.px;c.cz=c.mz+c.pz
  }
  const fast=Math.hypot(c.ux,c.uy,c.uz),whirl=Math.hypot(c.wx,c.wy,c.wz)
  if(fast>14){const q=14/fast;c.ux*=q;c.uy*=q;c.uz*=q}
  if(whirl>30){const q=30/whirl;c.wx*=q;c.wy*=q;c.wz*=q}
  gx+=c.ux*dt;gy+=c.uy*dt;gz+=c.uz*dt
  const q=c.q,hh=dt/2,x=q[0],y=q[1],z=q[2],w=q[3],{wx,wy,wz}=c
  q[0]=x+hh*(wx*w+wy*z-wz*y);q[1]=y+hh*(wy*w+wz*x-wx*z);q[2]=z+hh*(wz*w+wx*y-wy*x);q[3]=w-hh*(wx*x+wy*y+wz*z)
  const l=Math.hypot(q[0],q[1],q[2],q[3]);q[0]/=l;q[1]/=l;q[2]/=l;q[3]/=l
  frame(c)
  ax=R[1];ay=R[4];az=R[7]
  c.x=gx-ax*CG*s;c.y=gy-ay*CG*s;c.z=gz-az*CG*s
  c.angle+=(c.wx*ax+c.wy*ay+c.wz*az)*dt
  // What the renderer and the phase logic read.
  c.sx=c.x+ax*HEAD*s+R[0]*eu+R[2]*ew;c.sy=c.y+ay*HEAD*s+R[3]*eu+R[5]*ew;c.sz=c.z+az*HEAD*s+R[6]*eu+R[8]*ew
  c.slack=Math.max(0,c.len-Math.hypot(c.sx-c.cx,c.sy-TOP,c.sz-c.cz))
  c.ax=Math.atan2(-ax,ay);c.az=Math.atan2(-az,ay);c.lean=Math.acos(clamp(ay,-1,1))
  this.slack=c.slack>.02
 }
 // Every contact sphere of the claw against steel, glass and prizes: spring contact with stick-slip
 // friction, the reaction on the head, the hinge torques, and the coil that answers them.
 squeeze(dt,prizes=true){
  const c=this.claw,m=this.m,s=m.scale,P=pads.length,P3=P*3,o={},d={},F=this.head,R=c.R
  const load=this.load,stiff=this.stiff
  load[0]=load[1]=load[2]=stiff[0]=stiff[1]=stiff[2]=0
  F.fx=F.fy=F.fz=F.tx=F.ty=F.tz=0
  let best=null,most=0
  this.contacts.length=0
  for(const b of this.toys){b.grip=0;b.fingers=0}
  const gx=c.x+R[1]*CG*s,gy=c.y+R[4]*CG*s,gz=c.z+R[7]*CG*s,span=1.7*s
  const near=prizes?this.toys.filter(b=>!b.out&&Math.abs(b.x-gx)<span+b.r&&Math.abs(b.z-gz)<span+b.r&&b.y-b.eb<gy+span):[]
  const kg=m.weight*60,cg=.5*Math.sqrt(kg*this.M)
  for(let n=0;n<this.slots.length;n++){
   const slot=this.slots[n],i=n<P3?Math.floor(n/P):3
   let pad=i<3?pads[n%P]:hull[n-P3]
   if(m.box&&i<3){
    const a=pad,e=pads[n%P+1]||root,off=skin[n%P],was=slot.at||0
    let deep=-1,at=was
    for(const t of stations){
     const r=(lerp(a[2],e[2],t)+off)*s
     fingerPoint(c,m,i,lerp(a[0],e[0],t),lerp(a[1],e[1],t),o)
     let d=0
     for(const b of near)if(probe(b,o.x,o.y,o.z,r))d=Math.max(d,hit.depth)
     // Staying put is worth a little, so a contact does not hop along the strip.
     if(d>0&&d+(t===was?.02*s:0)>deep){deep=d+(t===was?.02*s:0);at=t}
    }
    pad=[lerp(a[0],e[0],at),lerp(a[1],e[1],at),lerp(a[2],e[2],at)+off,a[3]]
    if(at!==was&&slot.toy){
     // The same stretch of fabric or card goes with it to the new place.
     const B=slot.toy.R,f=fingerPoint(c,m,i,lerp(a[0],e[0],was),lerp(a[1],e[1],was),{})
     fingerPoint(c,m,i,pad[0],pad[1],o)
     const x=o.x-f.x,y=o.y-f.y,z=o.z-f.z
     slot.ax+=B[0]*x+B[3]*y+B[6]*z;slot.ay+=B[1]*x+B[4]*y+B[7]*z;slot.az+=B[2]*x+B[5]*y+B[8]*z
    }
    slot.at=at
   }
   const rad=(i<3?pad[2]:pad[3])*s
   if(i<3)fingerPoint(c,m,i,pad[0],pad[1],o);else tilt(c,s,pad[0],pad[1],pad[2],o)
   // Pad velocity is the head's own motion at this point. The swing of a finger on its pin is left out:
   // the link solve below already damps that, and counting it twice makes the pads chatter.
   const ox=o.x-gx,oy=o.y-gy,oz=o.z-gz
   const vx=c.ux+c.wy*oz-c.wz*oy,vy=c.uy+c.wz*ox-c.wx*oz,vz=c.uz+c.wx*oy-c.wy*ox
   if(i<3)fingerSweep(c,m,i,pad[0],pad[1],d)
   // A force on the head at this sphere: fx,fy,fz applied at px,py,pz, with the stiffness it had along nx,ny,nz.
   const push=(fx,fy,fz,px,py,pz,nx,ny,nz,k)=>{
    F.fx+=fx;F.fy+=fy;F.fz+=fz
    const lx=px-gx,ly=py-gy,lz=pz-gz
    F.tx+=ly*fz-lz*fy;F.ty+=lz*fx-lx*fz;F.tz+=lx*fy-ly*fx
    if(i<3){load[i]-=fx*d.x+fy*d.y+fz*d.z;const a=nx*d.x+ny*d.y+nz*d.z;stiff[i]+=k*a*a}
   }
   // Steel floor (the chute has none), the four panes and the chute guard.
   // Polished steel slides on glass far more easily than on the floor.
   const wall=(pen,nx,ny,nz,glass=false)=>{
    if(pen<=0)return
    const vn=vx*nx+vy*ny+vz*nz,N=Math.max(0,kg*pen-cg*vn)
    if(glass&&-vn>this.rap){this.rap=-vn;this.rapX=o.x/W}
    const tx=vx-vn*nx,ty=vy-vn*ny,tz=vz-vn*nz,q=-(ny>.5?.3:.12)*N/(Math.hypot(tx,ty,tz)+.12)
    push(N*nx+q*tx,N*ny+q*ty,N*nz+q*tz,o.x-nx*rad,o.y-ny*rad,o.z-nz*rad,nx,ny,nz,kg)
   }
   if(!inside(o))wall(rad-o.y,0,1,0)
   wall(rad-(o.x+W),1,0,0,true);wall(rad-(W-o.x),-1,0,0,true);wall(rad-(o.z+D),0,0,1,true);wall(rad-(D-o.z),0,0,-1,true)
   if(o.y<m.wall+rad){
    const top=Math.max(0,o.y-m.wall)
    if(o.z>gateZ-rad&&Math.abs(o.x-gateX)<rad){const e=o.x-gateX,l=Math.hypot(e,top)||1e-6;wall(rad+.015-l,e/l,top/l,0)}
    if(o.x<gateX+rad&&Math.abs(o.z-gateZ)<rad){const e=o.z-gateZ,l=Math.hypot(e,top)||1e-6;wall(rad+.015-l,0,top/l,e/l)}
   }
   let toy=null,deep=0,nx=0,ny=0,nz=0
   for(const b of near)if(probe(b,o.x,o.y,o.z,rad)&&hit.depth>deep){toy=b;deep=hit.depth;nx=hit.nx;ny=hit.ny;nz=hit.nz}
   if(!toy){
    if(slot.toy){this.onContact?.(slot.info,false);slot.toy=null}
    continue
   }
   const b=toy,B=b.R
   if(slot.toy!==b){
    if(slot.toy)this.onContact?.(slot.info,false)
    const ex=o.x-b.x,ey=o.y-b.y,ez=o.z-b.z
    slot.toy=b;slot.age=0;slot.set=0;slot.ax=B[0]*ex+B[3]*ey+B[6]*ez;slot.ay=B[1]*ex+B[4]*ey+B[7]*ez;slot.az=B[2]*ex+B[5]*ey+B[8]*ez
   }
   slot.age+=dt
   // Contact point on the fabric and its lever about the centre of gravity.
   const px=o.x-nx*(rad-deep),py=o.y-ny*(rad-deep),pz=o.z-nz*(rad-deep)
   const lx=px-b.x-b.gx,ly=py-b.y-b.gy,lz=pz-b.z-b.gz
   const ux=vx-(b.vx+b.wy*lz-b.wz*ly),uy=vy-(b.vy+b.wz*lx-b.wx*lz),uz=vz-(b.vz+b.wx*ly-b.wy*lx)
   // The bumper under the hub is a hard stop: a head squashes against it instead of swallowing it.
   const hard=Math.min(1.8,1.13/(b.soft+.3)),k=(i===3&&pad[4]==='hub'?54:9)*m.weight*hard/s,damp=Math.sqrt(k*b.mass),bulk=Math.min(1.2,(deep/(.085*s))**2)
   const un=ux*nx+uy*ny+uz*nz
   // Stuffing takes a set under a pad: within a moment part of the dent stops pushing back, so letting go
   // returns much less than squeezing took.
   // Card does neither.
   if(!m.box)slot.set+=(.45*deep-slot.set)*Math.min(1,dt/.12)
   const N=Math.max(0,k*Math.max(0,deep-slot.set)*(1+bulk)-damp*un)
   // Bristle friction: the pad drags a point of the fabric until the pull exceeds mu*N, then it slides.
   const wx=b.x+B[0]*slot.ax+B[1]*slot.ay+B[2]*slot.az,wy=b.y+B[3]*slot.ax+B[4]*slot.ay+B[5]*slot.az,wz=b.z+B[6]*slot.ax+B[7]*slot.ay+B[8]*slot.az
   let ex=o.x-wx,ey=o.y-wy,ez=o.z-wz
   const en=ex*nx+ey*ny+ez*nz;ex-=en*nx;ey-=en*ny;ez-=en*nz
   // Rubber lines the inner face of a fingertip and the bumper under the hub; the rest is bare metal. A pad sunk
   // into stuffing also sits in its own dent and has to climb out of it before it can slide.
   let mu=i===3&&pad[4]==='hub'?.6:.35
   if(i<3&&n%P<2){
    let ix=c.x-o.x,iy=c.y-o.y,iz=c.z-o.z
    const on=ix*R[1]+iy*R[4]+iz*R[7];ix-=on*R[1];iy-=on*R[4];iz-=on*R[7]
    const facing=-(nx*ix+ny*iy+nz*iz)/(Math.hypot(ix,iy,iz)||1)
    mu=lerp(.35,m.box?.8:.5+.42*b.soft,smooth((facing-.1)/.35))
   }
   mu+=.6*b.soft*Math.min(1,slot.set/rad)
   const kt=.8*k,ct=.5*damp
   let tx=kt*ex+ct*(ux-un*nx),ty=kt*ey+ct*(uy-un*ny),tz=kt*ez+ct*(uz-un*nz)
   const drag=Math.hypot(tx,ty,tz),limit=mu*N
   const slip=drag>limit
   if(slip){
    const q=limit/(drag||1);tx*=q;ty*=q;tz*=q
    const hx=o.x-tx/kt-b.x,hy=o.y-ty/kt-b.y,hz=o.z-tz/kt-b.z
    slot.ax=B[0]*hx+B[3]*hy+B[6]*hz;slot.ay=B[1]*hx+B[4]*hy+B[7]*hz;slot.az=B[2]*hx+B[5]*hy+B[8]*hz
   }
   const fx=tx-N*nx,fy=ty-N*ny,fz=tz-N*nz
   b.fx+=fx;b.fy+=fy;b.fz+=fz
   b.tx+=ly*fz-lz*fy;b.ty+=lz*fx-lx*fz;b.tz+=lx*fy-ly*fx
   if(N>0){if(i<3){b.fingers|=1<<i;b.grip+=N}else b.load=Math.max(b.load,Math.min(.085,N/m.weight*.03),Math.min(.24,deep*Math.max(0,ny)/b.b)/b.soft)}
   push(-fx,-fy,-fz,px,py,pz,nx,ny,nz,k*(1+3*bulk))
   const info=slot.info
   info.toy=b;info.point.x=px;info.point.y=py;info.point.z=pz;info.normal.x=nx;info.normal.y=ny;info.normal.z=nz
   info.depth=deep;info.radius=Math.min(rad,Math.sqrt(2*rad*deep));info.force=N;info.slip=slip;info.age=slot.age
   this.contacts.push(info)
   if(slot.age===dt)this.onContact?.(info,true)
   if(i<3&&b.grip>most){most=b.grip;best=b}
  }
  // Move what the claw did into the prizes before they are integrated.
  for(const b of near){
   if(!b.fx&&!b.fy&&!b.fz&&!b.tx&&!b.ty&&!b.tz)continue
   b.vx+=b.fx/b.mass*dt;b.vy+=b.fy/b.mass*dt;b.vz+=b.fz/b.mass*dt
   b.wx+=b.tx/b.I*dt;b.wy+=b.ty/b.I*dt;b.wz+=b.tz/b.I*dt
   b.press=Math.max(0,-b.fy);b.touch=6;b.asleep=false
   // Pads are patches, not points: squeezed stuffing soaks up twisting between the fingers.
   if(b.grip>0){
    const q=1/(1+16*b.grip/(b.mass*m.g)*dt)
    b.wx=c.wx+(b.wx-c.wx)*q;b.wy=c.wy+(b.wy-c.wy)*q;b.wz=c.wz+(b.wz-c.wz)*q
   }
   b.fx=b.fy=b.fz=b.tx=b.ty=b.tz=0
  }
  // One coil pulls a plunger and the plunger pulls three links. Each link gives a little, so a finger that
  // meets the prize first waits for the others; the plunger stops where the pads push back as hard as the coil pulls.
  // A solenoid pulls weakly while its plunger is far out and hardest when it is home, so the fingers start slowly,
  // snap shut, and hold a small prize much harder than one that keeps them spread.
  // The pins are stiff with the same induced braking while the coil is live and nearly free once it is cut.
  const g=m.rig,one=m.weight*.42*s,link=12*one,pin=link*(.005+.025*Math.min(1,this.coil*3))/dt
  // The return spring always pulls the plunger down; the coil has to beat it before it squeezes anything.
  // It pushes harder the further the fingers have come in, so at a low voltage an empty claw hangs half open.
  // A leaning or rocking head cocks the plunger in its bushing, and it needs a moment to come free again.
  const cock=clamp((c.lean-.15)/.5+(Math.hypot(c.wx,c.wy,c.wz)-Math.abs(c.wx*R[1]+c.wy*R[4]+c.wz*R[7]))*.3,0,1)
  this.cock+=(cock-this.cock)*Math.min(1,dt/(cock>this.cock?.04:.6));this.pull=g.coil*(1-g.bind*this.cock)
  const spring=.45*3*one,q=c.closed,want=this.coil*this.pull*(3*one*lerp(g.far,1.1,smooth(q))+1.45*spring)
  // A plunger moving inside a live coil is braked by the current it induces; with the coil off it falls freely.
  const mass=g.inert*one,grease=(g.grease+g.eddy*this.coil)*one
  let num=want-spring*(.55+.9*q)+mass*c.cv/dt,den=mass/(dt*dt)+grease/dt+.9*spring
  for(let i=0;i<3;i++){
   const S=stiff[i]+pin,e=link*(q+g.bent[i]-c.f[i])-load[i]
   num-=load[i]+S*e/(link+S);den+=S*link/(link+S)
  }
  let move=num/den
  // Ease back the plunger stop, leaving each finger free to open farther under
  // load. Its travel starts at the actual grip width and continues through carry.
  if(this.apex!=null&&(this.phase==='lift'||this.phase==='carry')){
   const limit=this.apex-this.stroke*smooth(this.eased/.2)
   move=Math.min(move,limit-q)
  }
  // End stops: fully open the fingers knock against the neck, fully shut the spider meets the coil.
  if(q+move<0){c.cv=-g.clack*move/dt;move=-q}else if(q+move>1){c.cv=-g.clack*move/dt;move=1-q}else c.cv=move/dt
  if(Math.abs(c.cv)<.02&&(q+move<=0||q+move>=1))c.cv=0
  c.closed=q+move
  let back=0
  for(let i=0;i<3;i++){
   const S=stiff[i]+pin,e=link*(q+g.bent[i]-c.f[i])-load[i]
   c.f[i]=clamp(c.f[i]+(e+link*move)/(link+S),-.09,1.05)
   back+=Math.max(0,link*(c.closed+g.bent[i]-c.f[i]))
  }
  c.power=back/(3*one)
  return best
 }
 update(dt,dx=0,dz=0){
  this.time+=dt;this.t+=dt;this.rap=0
  const {phase:f,claw:c,t,m,mode}=this
  const s=m.scale
  let wind=0
  if(f==='aim'||f==='seek'){
   this.moving(f==='aim'?dx:0,f==='aim'?dz:0,dt)
   // 'Down delay': the board waits a moment after the button before it starts the reel.
   if(f==='seek'&&!this.target&&Math.hypot(c.vx,c.vz)<.05&&(this.wait=(this.wait||0)+dt)>=m.rig.down){this.wait=0;this.touch()}
  }else if(f==='lower'){
   // 후리기 winds the head up against the swing direction before it comes down.
   if(mode===3){
    // 후리기: the trolley rocks at the pendulum's own pace, so the head arrives already swinging.
    this.pump=(this.pump||0)+Math.sqrt(m.g/(c.len+(HEAD-CG)*s))*dt
    const v=-SPEED*.9*Math.cos(this.pump)
    this.drive(this.dir.x*v,this.dir.z*v,dt)
   }
   else this.drive(0,0,dt)
   // The reel pays out until its slack switch has been open for a moment, so some cable always piles up
   // after the head has landed: on a flat spot it stays put, on a shoulder it leans or lies down.
   wind=DOWN
   // Slack switch: a sprung lever on the cable that drops once the cable carries less than a set share of the head.
   // A fresh spring trips early; a tired one lets more cable out first.
   this.landed=c.tension<m.rig.trip&&t>.15?this.landed+dt:Math.max(0,this.landed-dt)
   if(this.landed>(this.lag??m.lag)||c.len>=this.reach-1e-6)this.enter('close')
  }else if(f==='close'){
   this.drive(0,0,dt)
   // The board waits for the head to settle, brings the coil up over its 'claw time', then waits again.
   const g=m.rig
   this.coil=clamp((t-g.pause)/g.shut,0,1)
   if(t>=g.pause+g.shut+g.dwell){
    const b=this.hit=this.gripped||this.hit
    if(this.gripped&&mode<2){this.held=b;this.caught=true}
    if(mode>=2)this.enter('strike');else this.enter('lift')
   }
  }else if(f==='strike'){
   const a=mode===2,p=this.dir
   // 치기 shoves with the closed claw; 후리기 runs the trolley past so the swinging head sweeps through.
   this.coil=1
   this.drive(p.x*SPEED*(a?.8:1.4),p.z*SPEED*(a?.8:1.4),dt,a?ACCEL:ACCEL*1.6)
   wind=a?-UP*.3:-UP*.25
   if(!this.struck&&t>.12){this.struck=true;this.emit('impact',this)}
   if(t>(a?.5:.6)){this.miss=a?'밀어냈어요':'휘둘렀어요';this.coil=0;this.enter('home')}
  }else if(f==='lift'||f==='carry'){
   const lift=f==='lift',g=m.rig
   // Three holding voltages, as on a real board: full while grabbing and for the first moments of the lift, then
   // the play's own holding voltage, and from the top onwards a lower one still, unless this is a strong play.
   const age=lift?t:9
   if(this.topped)this.eased+=dt
   const third=this.strong||mode===1?1:lerp(1,g.third,smooth(this.eased/.2))
   // Dragging runs the reel and the trolley together and holds at four fifths of the round's voltage.
   this.coil=this.coil&&lerp(1,this.hold*(mode===1?.8:1),smooth((age-.3)/.55))*third
   if(lift){
    this.drive(0,0,dt)
    // A dragged box has to come clear of the one it lay on, or the two of them drag on each other.
    const top=mode===1?TOP-HEAD*s-Math.max(.56*s,this.start.y+(m.box?.26:.2)):this.held?this.high:this.rest
    wind=c.len>top+.005?-UP:0
    if(wind===0&&t>.2){
     // 'Top delay'. An empty claw travels to the chute and opens there all the same.
     if(!this.topped&&this.backoff&&this.held&&!this.strong){
      this.apex=c.closed
      // Wide boxes and jumbo prizes are already holding the fingers apart.
      const travel=g.relief+(m.box||m.tower ? .08 : .11)*this.random()
      this.stroke=Math.min(this.apex*.60,travel)
     }
     this.topped=true
     const pause=this.apex!=null?Math.max(.29,g.top):g.top
     if((this.rested+=dt)>=(mode===1?0:pause)){
      if(!this.caught)this.miss='집게가 비껴갔어요'
      this.enter(this.held||mode===0?'carry':'home')
     }
    }
   }else{
    if(!this.held)this.manual=false
    else if(dx||dz||this.target)this.manual=true
    if(this.manual)this.moving(dx,dz,dt,g.speed*.82)
    else{
     // The board runs an empty claw back faster than it lets the player drive.
     const ex=this.exit.x-c.mx,ez=this.exit.z-c.mz,d=Math.hypot(ex,ez),top=this.held?g.speed:g.speed*1.4
     if(d<.02&&Math.hypot(c.vx,c.vz)<.2){this.drive(0,0,dt,g.ramp);this.arrived=(this.arrived||0)+dt}
     else{const v=Math.min(top,Math.sqrt(2*g.ramp*.5*d)+.05);this.drive(ex/d*v,ez/d*v,dt,g.ramp);this.arrived=0}
     // A box hangs lower in the fingers than a doll, so it needs more room over the chute's lip.
    if(mode===1){const top=TOP-HEAD*s-(m.wall+(m.box?.58:.5));wind=c.len>top?-UP*.5:0}
    }
    if(!this.manual&&this.arrived>.12||this.manual&&t>3.6){
     this.arrived=0
     this.free(this.manual?'원하는 곳에 놓았어요':'');this.coil=0;this.enter('home')
    }
   }
  }else if(f==='home'){
   this.coil=0
   wind=c.len>this.rest+.005?-UP:c.len<this.rest-.005?DOWN*.6:0
   // Let the fingers open and the prize fall clear before the trolley leaves.
   if(t>.45){
    const ex=idle.x-c.mx,ez=idle.z-c.mz,d=Math.hypot(ex,ez)
    const {speed,ramp}=m.rig
    if(d<.02){this.drive(0,0,dt,ramp);if(Math.hypot(c.vx,c.vz)<.05&&wind===0&&!this.homed)this.homed=this.t}
    else{const v=Math.min(speed,Math.sqrt(2*ramp*.5*d)+.05);this.drive(ex/d*v,ez/d*v,dt,ramp)}
   }else this.drive(0,0,dt)
   if(this.homed&&t>this.homed+.25||t>6){
    this.homed=0
    this.toys=this.toys.filter(b=>!b.out)
    if(this.toys.length<(m.mini?21:m.tower?9:14)){
     for(let i=0;i<4;i++)this.spawn(m.pool[Math.floor(this.random()*m.pool.length)],this.random()*2.6-1,1.7+i*.25,-.8+this.random()*.96)
    }
    if(!this.wins.length&&!this.miss)this.miss=this.caught?'턱에 걸려 못 넘어갔어요':'집게가 비껴갔어요'
    this.hit=null;this.target=null;this.manual=false;this.enter('settle')
   }
  }else if(f==='settle'){
   this.drive(0,0,dt)
   if(t>.7){this.enter('aim');this.emit('done',this)}
  }
  // Contacts are stiff next to the weight of a plush, so each 120 Hz step is taken as two half steps.
  // A small machine is a faster machine: everything in it swings and rings about 1.5 times quicker,
  // so its contacts are stepped that much finer.
  const SUB=m.mini?3:2
  if(this.phase!=='aim'&&this.phase!=='settle'){
   let best=null
   for(let n=0;n<SUB;n++){
    best=this.squeeze(dt/SUB)
    this.hang(dt/SUB,wind)
    this.physics(dt/SUB,false)
   }
   this.gripped=best&&best.grip>.12*m.weight?best:null
   if(this.phase==='lower'||this.phase==='close'){if(best)this.hit=best}
   this.watch(dt)
  }else{
   // Between plays the head only swings; refilled prizes settle underneath it.
   // Glass and steel still stop it: a head that is still swinging when it reaches a corner knocks on the pane.
   for(let n=0;n<SUB;n++){this.squeeze(dt/SUB,false);this.hang(dt/SUB,wind)}
   if(this.phase==='settle')this.physics(dt,false)
  }
  // A finger or the hub rapping on a pane.
  if(this.rap>1&&this.time-(this.rapped??-1)>.4){this.rapped=this.time;this.emit('knock',this)}
  // What the doll shader reads as squeeze: closed/stop runs from 0 (free) to 1 (full coil force on fabric).
  this.stop=c.closed/Math.max(.04,Math.min(1,c.power*1.25))
 }
 // Decide from the contacts alone whether a prize is being carried or has just got away.
 watch(dt){
  const f=this.phase,c=this.claw
  if(f!=='lift'&&f!=='carry')return
  const b=this.held
  if(b){
   if(b.fingers||b.out)this.lost=0
   else if((this.lost=(this.lost||0)+dt)>.09||b.y<c.y-b.Y*2.2){
    this.lost=0
    this.free(f==='lift'?'들자마자 쏙 빠졌어요':'아깝다! 집게가 풀렸어요',false)
   }
   if(b.out)this.held=null
  }else if(this.gripped&&!this.gripped.rest&&this.gripped.y>c.y-this.gripped.Y*1.6&&this.coil>0&&this.mode<2){
   // Caught late, for example hooked by one ear while rising.
   this.held=this.gripped;this.caught=true;this.miss=''
  }
 }
 physics(dt,initial){
  const {m,toys:a}=this,g=m.g,hard=Math.sqrt(g/9.6),h=dt*120
  const air=.994**h,roll=.992**h,rub=.93**h,scrape=.97**h,edge=.91**h
  for(let b of a){
   b.load*=.9**h;b.impact*=.956**h
   if(b.touch>0)b.touch--
   // A prize that has lain still sleeps: it neither sinks nor creeps until the claw or a moving neighbour wakes it.
   if(b.asleep){b.ox=b.x;b.oy=b.y;b.oz=b.z;continue}
   if(b.rest&&!b.out){
    // Whatever the doll rested on last step holds it by friction: a push below mu*(weight+press) moves nothing,
    // and its patch resists tipping until the turning moment beats (weight+press) times the patch radius.
    const bear=g+(b.press||0)/b.mass,v=Math.hypot(b.vx,b.vz),grip=(m.box?.45:.7)*bear*dt
    const q=v>grip?1-grip/v:0;b.vx*=q;b.vz*=q
    const rx=b.vz*.72,rz=-b.vx*.92,ex=b.wx-rx,ey=b.wy,ez=b.wz-rz,e=Math.hypot(ex,ey,ez),brake=bear*b.mass*.5*b.er/b.I*dt
    const keep=e>brake?(1-brake/e)*(1-Math.min(1,dt*14)):0
    b.wx=rx+ex*keep;b.wy=ey*keep;b.wz=rz+ez*keep
    if(m.box&&!b.fingers){
     const flat=v=>Math.round(v/(Math.PI/2))*(Math.PI/2),t=Math.min(1,dt*9)
     if(Math.abs(flat(b.rx)-b.rx)+Math.abs(flat(b.rz)-b.rz)>1e-4){b.rx+=(flat(b.rx)-b.rx)*t;b.rz+=(flat(b.rz)-b.rz)*t;orient(b,m)}
    }
   }
   b.rest=0;b.press=0;b.ox=b.x;b.oy=b.y;b.oz=b.z
   b.vy-=dt*g;b.y+=b.vy*dt;b.x+=b.vx*dt;b.z+=b.vz*dt
   b.vx*=air;b.vz*=air
   if(b.wx*b.wx+b.wy*b.wy+b.wz*b.wz>1e-5){spin(b,dt);orient(b,m);b.wx*=roll;b.wy*=roll;b.wz*=roll}
  }
  for(let pass=0;pass<3;pass++){
   for(let i=0;i<a.length;i++){
    const b=a[i]
    if(b.out)continue
    const r=b.er
    if((b.x<-W+r*.91&&b.vx<0)||(b.x>W-r*.91&&b.vx>0))b.vx*=-.53
    if((b.z<-D+r*.91&&b.vz<0)||(b.z>D-r*.91&&b.vz>0))b.vz*=-.53
    b.x=clamp(b.x,-W+r*.91,W-r*.91);b.z=clamp(b.z,-D+r*.91,D-r*.91)
    let gate=inside(b)
    if(!gate&&b.y<m.wall+b.eb*.43){
     let dx=Math.max(0,b.x-gateX),dz=Math.min(0,b.z-gateZ),l=Math.hypot(dx,dz)
     const limit=r*.93*clamp((m.wall+b.eb*.43-b.y)/.16,0,1)
     if(l<limit&&l>0){b.x+=dx*(limit/l-1);b.z+=dz*(limit/l-1);b.vx*=edge;b.vz*=edge}
    }
    if(gate&&!initial){
     if(b.y<.04){b.out=true;this.wins.push(prize(m,b.k,b.special));this.emit('win',this)}
     continue
    }
    if(gate&&initial)b.x=gateX+r*.83
    let floor=b.eb*(1-.075*b.soft)
    if(b.y<floor){
     b.y=floor;b.rest=1
     if(b.vy<-.7*hard)b.impact=Math.min(.2,Math.abs(b.vy)*.046/hard)
     b.vy=Math.max(0,-b.vy*.105);b.vx*=scrape;b.vz*=scrape
    }
    for(let j=0;j<i;j++){
     const p=a[j]
     if(p.out)continue
     if(b.asleep&&p.asleep)continue
     const R=r+p.er,H=b.eb+p.eb
     let x=b.x-p.x,z=b.z-p.z,y=b.y-p.y
     if(Math.abs(x)>R*1.12||Math.abs(z)>R*1.12||Math.abs(y)>H*1.12)continue
     const squash=(b.soft+p.soft)*.052
     let length=(m.box?Math.max(Math.abs(x)/R,Math.abs(y)/H,Math.abs(z)/R):Math.sqrt((x*x+z*z)/(R*R)+y*y/(H*H)))||.001
     const v=1-squash-length
     if(b.asleep||p.asleep){
      const q=b.asleep?p:b,o=b.asleep?b:p
      if(length<1.12&&(Math.hypot(q.vx,q.vy+g*dt,q.vz)>.25*hard||v>.07)){o.asleep=false;o.calm=0}
     }
     if(v<=0)continue
     let nx=x/(R*length),nz=z/(R*length),ny=y/(H*length)
     if(m.box){
      const sides=[Math.abs(x)/R,Math.abs(y)/H,Math.abs(z)/R]
      const dim=sides.indexOf(Math.max(...sides))
      nx=dim===0?Math.sign(x):0;ny=dim===1?Math.sign(y):0;nz=dim===2?Math.sign(z):0
     }
     const wt=p.asleep?1:b.asleep?0:p.mass/(p.mass+b.mass)
     const vertical=Math.abs(ny)>.69
     let correction=v*R*(vertical?.24:.91)
     b.x+=nx*correction*wt;b.z+=nz*correction*wt
     p.x-=nx*correction*(1-wt);p.z-=nz*correction*(1-wt)
     let lift=v*H*(vertical?1.05:.72)*ny
     b.y+=lift*wt;p.y-=lift*(1-wt)
     let closing=(b.vx-p.vx)*nx+(b.vy-p.vy)*ny+(b.vz-p.vz)*nz
     if(closing<0){
      const force=-closing*1.06,side=vertical?.25:1
      b.vx+=force*nx*wt*side;b.vz+=force*nz*wt*side;b.vy+=force*ny*wt
      p.vx-=force*nx*(1-wt)*side;p.vz-=force*nz*(1-wt)*side;p.vy-=force*ny*(1-wt)
      if(force>1.15*hard)b.impact=p.impact=Math.min(.19,force*.041/hard)
     }
     // Fabric on fabric: what the two slid past each other this step is undone, up to mu times the push apart.
     let ux=nx/R,uy=ny/H,uz=nz/R
     const ul=Math.hypot(ux,uy,uz)||1;ux/=ul;uy/=ul;uz/=ul
     const apart=Math.abs(nx*correction*ux+lift*uy+nz*correction*uz)*(m.box?.35:.5)
     let sx=b.x-b.ox-p.x+p.ox,sy=b.y-b.oy-p.y+p.oy,sz=b.z-b.oz-p.z+p.oz
     const sn=sx*ux+sy*uy+sz*uz;sx-=sn*ux;sy-=sn*uy;sz-=sn*uz
     const slid=Math.hypot(sx,sy,sz)
     if(slid>1e-9){
      const q=Math.min(1,apart/slid)
      b.x-=sx*q*wt;b.y-=sy*q*wt;b.z-=sz*q*wt;p.x+=sx*q*(1-wt);p.y+=sy*q*(1-wt);p.z+=sz*q*(1-wt)
      let tx=b.vx-p.vx,ty=b.vy-p.vy,tz=b.vz-p.vz
      const tn=tx*ux+ty*uy+tz*uz;tx-=tn*ux;ty-=tn*uy;tz-=tn*uz
      b.vx-=tx*q*wt;b.vy-=ty*q*wt;b.vz-=tz*q*wt;p.vx+=tx*q*(1-wt);p.vy+=ty*q*(1-wt);p.vz+=tz*q*(1-wt)
     }
     if(vertical){
      const lower=ny>0?p:b,upper=ny>0?b:p
      lower.load=Math.max(lower.load,.052);upper.rest=1
      b.vx*=rub;b.vz*=rub;p.vx*=rub;p.vz*=rub
     }
    }
   }
  }
  for(const b of a){
   if(b.asleep||b.out)continue
   const speed=Math.hypot(b.x-b.ox,b.y-b.oy,b.z-b.oz)/dt
   if(b.rest&&!b.touch&&speed<.16*hard){if((b.calm+=dt)>.3){b.asleep=true;b.vx=b.vy=b.vz=b.wx=b.wy=b.wz=0}}else b.calm=0
  }
 }
}
