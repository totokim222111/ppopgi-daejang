// How far the head leans on a prize picked at random and aimed a little off: 16 drops per machine.
// node qa/land.mjs
import {Board,machines,step} from '../src/sim.js'
const deg=r=>Math.round(r*180/Math.PI)
for(const id of [0,1,2,3,4,5]){
 const leans=[],ends=[],yaws=[]
 for(let k=0;k<16;k++){
  const b=new Board(machines[id],37+k*11),c=b.claw
  for(let i=0;i<60;i++)b.update(step)
  const t=b.toys[(k*7)%b.toys.length];b.aim(t.x+(k%3-1)*.3*t.r,t.z+((k>>1)%3-1)*.3*t.r)
  for(let i=0;i<360;i++)b.update(step)
  b.drop(0,37+k)
  let lean=0,n=0,end=0,yaw0=null,dyaw=0
  while(b.phase!=='lift'&&b.phase!=='aim'&&n<2000){b.update(step);n++
   if(b.phase==='lower'||b.phase==='close'){lean=Math.max(lean,c.lean);if(b.contacts.length){if(yaw0===null)yaw0=c.angle;dyaw=Math.max(dyaw,Math.abs(c.angle-yaw0))}}
   if(b.phase==='close')end=c.lean}
  leans.push(deg(lean));ends.push(deg(end));yaws.push(deg(dyaw))
 }
 const med=a=>[...a].sort((x,y)=>x-y)[8]
 console.log(machines[id].name.padEnd(7),'trip',machines[id].rig.trip.toFixed(2),'lean median',med(leans),'max',Math.max(...leans),'>35°:',leans.filter(v=>v>35).length+'/16','| at end of closing median',med(ends),'| turn after touching median',med(yaws),'max',Math.max(...yaws))
}
