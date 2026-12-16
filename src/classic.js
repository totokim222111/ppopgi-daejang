import {PI,group,paint,box,ball,cyl,wire,shadow,reduced} from './stage.js'
import {clamp,smooth} from './sim.js'

export const roster=['beanie','mint','rose']
export function loadCast(){} // The original avatar uses only the game's built-in shapes.

// Restore the pom hat, yellow hoodie and smiling backpack from the original player.
export function person(scene,{id,seed=0}){
 const hero=id==='beanie',mint=id==='mint'
 const p=group(scene),body=group(p),face=group(body,0,1.04,.022)
 const scale=hero?1.32:mint?1.47:1.42
 p.name=id;p.scale.setScalar(scale)
 const fabric=paint(hero?'#ffb028':mint?'#26d2bd':'#ff829e',.88)
 const hair=paint(hero?'#341e30':mint?'#182539':'#743929',.67)
 const navy=paint(mint?'#285793':hero?'#262144':'#534872',.86)
 const skin=paint('#ffbd90',.85),bag=paint(hero?'#ef4544':mint?'#147778':'#af3958',.63)
 const cream=paint('#fff6ed'),ink=paint('#191623'),blush=paint('#f88170')
 ball(body,fabric,0,.59,0,.252,.289,.201)
 ball(body,fabric,0,.77,-.08,.29,.158,.231)
 ball(face,skin,0,-.04,0,.288,.264,.264)
 ball(face,hair,0,.025,-.069,.324,.314,.274)
 for(let i=-2;i<=2;i++){
  const bang=ball(face,hair,i*.107,.123,.202-Math.abs(i)*.017,.093,.115,.072)
  bang.rotation.z=mint?.39:-.39
 }
 const feet=[]
 for(const f of [-1,1]){
  ball(face,skin,f*.292,-.07,0,.047,.063,.062)
  ball(face,hair,f*.257,.012,.085,.064,hero?.14:.18,.101)
  ball(face,ink,f*.113,-.05,.244,.022,.034,.011)
  ball(face,blush,f*.164,-.11,.212,.041,.021,.012)
  const leg=group(p,.102*f,.413,0),foot=group(p,.102*f,.083,.036)
  ball(leg,navy,0,-.134,0,.091,.219,.1)
  box(foot,cream,0,0,0,.193,.157,.286,.065)
  box(foot,bag,0,.001,.011,.199,.039,.22,.014)
  const arm=group(body,f*.23,.712,0)
  arm.rotation.z=f*.21
  ball(arm,fabric,0,-.116,0,.096,.203,.109)
  ball(arm,skin,0,-.302,.017,.068,.078,.076)
  feet.push({f,leg,foot,arm,shade:shadow(p,.102*f,.008,.036,.5,.64)})
  if(hero)box(body,bag,f*.145,.631,-.042,.042,.389,.362,.022)
 }
 wire(face,ink,[[-.035,-.139,.246],[0,-.154,.242],[.035,-.139,.246]],.007,12)
 if(hero){
  ball(face,bag,0,.21,-.026,.332,.227,.334)
  cyl(face,bag,0,.171,-.024,.35,.108)
  ball(face,cream,0,.471,-.042,.094,.092,.094)
  box(body,bag,0,.585,-.196,.347,.381,.165,.079)
  box(body,navy,0,.53,-.276,.277,.16,.067,.038)
  for(const f of [-1,1]){
   ball(body,cream,f*.083,.545,-.311,.016,.026,.012)
   ball(body,bag,f*.12,.756,-.22,.054,.066,.043)
  }
  wire(body,cream,[[-.038,.536,-.313],[0,.507,-.315],[.038,.536,-.313]],.006,12)
 }else{
  if(mint){
   ball(face,hair,0,.236,-.252,.154,.146,.158)
   cyl(face,fabric,0,.17,-.23,.121,.061)
  }else{
   ball(face,hair,0,-.096,-.119,.329,.233,.226)
   box(face,fabric,.201,.123,.226,.105,.031,.024,.01).rotation.z=-.48
  }
  ball(body,cream,0,.776,.04,.212,.085,.175)
  wire(body,bag,[[-.2,.77,.119],[0,.62,.206],[.19,.478,.153]],.026,14)
  box(body,bag,.201,.457,.121,.162,.126,.127,.028)
 }
 const mats=new Set()
 p.traverse(o=>{if(o.isMesh&&!o.material.transparent)mats.add(o.material)})
 const st={cheer:0,slump:0,alpha:1}
 let phase=seed%1,walk=0,wait=0
 // During the support half-cycle a shoe moves back exactly as far as its hip advances.
 const stride=1.18
 return {p,st,
  face(yaw,dt,rate=8){
   const gap=yaw-p.rotation.y,d=Math.atan2(Math.sin(gap),Math.cos(gap)),turn=clamp(d,-rate*dt,rate*dt)
   p.rotation.y+=turn
   return d-turn
  },
  pose(dt,time,speed,waiting=0){
   phase=(phase+speed*dt/(stride*scale))%1
   walk+=(clamp(speed/.55,0,1)-walk)*(1-Math.exp(-dt*22))
   wait+=(waiting-wait)*(1-Math.exp(-dt*10))
   const wave=Math.cos(phase*2*PI)*walk
   body.position.y=-.042*wave*wave+(reduced?0:Math.sin(time*3+seed)*.006)*(1-walk)
   body.rotation.z=wave*.03
   body.rotation.x=wait*.12+st.slump*.15
   face.rotation.x=-.05+wait*.18+st.slump*.2
   for(const {f,leg,foot,arm,shade} of feet){
    const u=(phase+(f<0?.5:0))%1,t=Math.max(0,2*u-1)
    const z=stride*.25*(u<.5?1-4*u:2*smooth(t)-1)*walk
    const lift=.134*Math.sin(PI*t)**2*walk
    const length=.33-lift+body.position.y
    leg.position.y=.413+body.position.y
    leg.rotation.x=-Math.atan2(z,length)
    leg.scale.y=Math.hypot(length,z)/.33
    foot.position.set(.102*f,.083+lift,.036+z)
    foot.rotation.x=.23*Math.sin(2*PI*t)*walk
    shade.position.z=foot.position.z
    shade.material.opacity=st.alpha*clamp(.98-lift*6,.15,.98)
    arm.rotation.x=f*wave*.59-wait*1.12-st.cheer*2.35
   }
  },
  fade(a){
   if(Math.abs(st.alpha-a)<.004)return
   st.alpha=a;p.visible=a>.03
   for(const mat of mats){
    if(mat.transparent!==(a<.995)){mat.transparent=a<.995;mat.needsUpdate=true}
    mat.opacity=a
   }
  }
 }
}
