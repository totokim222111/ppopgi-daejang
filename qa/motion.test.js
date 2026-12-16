// What the footage study added: a head that turns on its cable, travel that stops short of the glass, the board's
// delays and three holding voltages, an empty claw that still goes to the chute, and machines that differ by wear.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Board, machines, step, goal, W, D, pads, fingerPoint, surface} from '../src/sim.js'
import {stage, scenes} from './scenes.mjs'
const circuit=[[1,0],[0,1],[-1,0],[0,-1]],corners=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
// Four seconds of gentle steering round the middle of the cabinet, nowhere near a pane.
function wander(m,seed){
 const b=new Board(m,seed),c=b.claw
 let lo=c.angle,hi=c.angle,knocks=0
 b.emit=e=>{if(e==='knock')knocks++}
 for(let i=0;i<480;i++){
  const [x,z]=circuit[Math.floor(i/40)%4]
  b.update(step,x*.6,z*.6);lo=Math.min(lo,c.angle);hi=Math.max(hi,c.angle)
 }
 return {turn:hi-lo,knocks,angle:c.angle}
}
test('The head turns on its cable in plain travel, either way round, and more on a worn machine',()=>{
 for(const m of machines){
  const a=wander(m,37)
  // Ten to a few tens of degrees in four seconds with nothing touching it, and never round and round.
  assert.ok(a.turn>.1&&a.turn<1.6,m.name+' '+a.turn);assert.equal(a.knocks,0)
  assert.equal(wander(m,37).angle,a.angle)
 }
 const spin=new Set();for(let s=1;s<=12;s++)spin.add(Math.sign(new Board(machines[1],s).claw.wy))
 assert.deepEqual([...spin].sort(),[-1,1])
 const mean=id=>[37,38,39,40].reduce((n,s)=>n+wander(machines[id],s).turn,0)/4
 assert.ok(machines[3].rig.wear>machines[1].rig.wear);assert.ok(mean(3)>mean(1))
})
test('Travel stops where the open fingers clear the glass, and a rap on a pane is heard',()=>{
 const o={}
 for(const m of machines){
  const b=new Board(m,37),c=b.claw,s=m.scale,raps=[]
  b.emit=e=>{if(e==='knock')raps.push(b.time)}
  let past=0,deep=0
  for(let i=0;i<2400;i++){
   const [x,z]=corners[Math.floor(i/150)%8]
   b.update(step,x,z)
   past=Math.max(past,Math.abs(c.mx)-b.lim.x,Math.abs(c.mz)-b.lim.z)
   for(let k=0;k<3;k++)for(const p of pads){
    fingerPoint(c,m,k,p[0],p[1],o)
    deep=Math.max(deep,Math.abs(o.x)+p[2]*s-W,Math.abs(o.z)+p[2]*s-D)
   }
  }
  assert.ok(past<1e-9);assert.ok(deep<.03,m.name+' '+deep)
  // Driven hard into every corner the swinging head does reach the panes, and says so no more than twice a second.
  assert.ok(raps.length>0)
  for(let i=1;i<raps.length;i++)assert.ok(raps[i]-raps[i-1]>.4-step)
  // The release point over the chute is inside the same limits.
  assert.ok(Math.abs(b.exit.x)<=b.lim.x&&b.exit.z<=b.lim.z&&b.exit.x>=goal.x&&b.exit.z<=goal.z)
 }
 // A bigger claw has less room to travel.
 assert.ok(new Board(machines[4],37).lim.x<new Board(machines[0],37).lim.x-.2)
})
test('The board keeps its own time: down delay, claw time, top delay and three holding voltages',()=>{
 for(const id of [1,4])for(const strong of [false,true]){
  const b=stage(id,37,[]),c=b.claw,g=b.m.rig
  for(let i=0;i<300;i++)b.update(step)
  const at={};b.emit=e=>{if(!(e in at))at[e]=b.time}
  const press=b.time
  b.drop(0,37);b.hold=.6;b.strong=strong
  let first=null,topped=null,carried=null
  for(let i=0;i<6000&&b.phase!=='aim';i++){
   b.update(step)
   if(b.phase==='close'&&first===null&&c.closed>.02)first=b.time-at.close
   if(b.topped&&topped===null)topped=b.time
   if(b.phase==='carry'&&carried===null&&b.t>.4)carried=b.coil
  }
  const near=(a,v,tol=.02)=>assert.ok(Math.abs(a-v)<tol,id+' '+a+' ~ '+v)
  near(at.lower-press,g.down)
  near(at.lift-at.close,g.pause+g.shut+g.dwell)
  // No finger moves before the coil has any voltage on it.
  assert.ok(first>g.pause)
  near(at.carry-topped,g.top)
  // From the top onwards an ordinary play holds at the third, lower voltage; a strong one keeps what it had.
  near(carried,strong?.6:.6*g.third,.005)
  assert.ok(g.third<1)
 }
 // The machines are not set alike.
 assert.ok(new Set(machines.map(m=>m.rig.top)).size>3&&new Set(machines.map(m=>m.rig.shut)).size>3)
})
test('An empty claw still goes to the chute and opens there, and a weakly held one hangs half open',()=>{
 function miss(hold){
  const b=stage(1,37,[['rakko',0,0]]),c=b.claw
  b.aim(1.3,-.9);for(let i=0;i<300;i++)b.update(step)
  const events=[];let home=null,where=null,open=null,shut=1
  b.emit=e=>{events.push(e);if(e==='home'){home=b.time;where={x:c.mx,z:c.mz}}}
  b.drop(0,37);b.hold=hold;b.strong=hold>.8
  for(let i=0;i<6000&&b.phase!=='aim';i++){
   b.update(step)
   if(b.phase==='carry'&&b.t>.3)shut=Math.min(shut,c.closed)
   if(home!==null&&open===null&&c.closed<.1)open=b.time-home
  }
  return {b,events,where,open,shut}
 }
 const firm=miss(.9),weak=miss(.25)
 for(const r of [firm,weak]){
  assert.ok(r.events.indexOf('carry')>r.events.indexOf('lift')&&r.events.indexOf('home')>r.events.indexOf('carry'))
  assert.ok(Math.hypot(r.where.x-r.b.exit.x,r.where.z-r.b.exit.z)<.03)
  assert.equal(r.b.miss,'집게가 비껴갔어요');assert.equal(r.b.wins.length,0)
  // The coil is cut and the return spring throws the fingers open at once.
  assert.ok(r.open<.3)
 }
 assert.ok(firm.shut>.9);assert.ok(weak.shut<.5&&weak.shut>.05)
})
test('Coming down on the side of a prize tips the head over and turns it',()=>{
 const flat=scenes.centre().log
 for(const dx of [.2,-.2]){
  const b=stage(1,37,[['koopa',0,0]]),c=b.claw,t=b.toys[0]
  b.aim(t.x+dx,t.z+.1);for(let i=0;i<300;i++)b.update(step)
  b.drop(0,37);b.hold=.9
  let before=null,turn=0,lean=0
  for(let i=0;i<6000&&b.phase!=='lift';i++){
   b.update(step)
   if(b.phase!=='lower'&&b.phase!=='close')continue
   if(!b.contacts.length&&b.phase==='lower')before=c.angle
   else if(before!==null)turn=Math.max(turn,Math.abs(c.angle-before))
   lean=Math.max(lean,c.lean)
  }
  assert.ok(lean>.3&&lean>3*flat.lean,dx+' lean '+lean)
  assert.ok(turn>.08,dx+' turn '+turn)
 }
})
test('The slack switch usually stops the reel at once and sticks on some plays, more often on a worn machine',()=>{
 const stuck=m=>{
  const b=new Board(m,37);let n=0
  for(let s=1;s<=400;s++){
   b.phase='aim';b.drop(0,s)
   // Either the board's own delay, or a seventh to a quarter of a second when the lever sticks.
   const r=b.lag;assert.ok(r===m.lag||r>=.14&&r<=.26,m.name+' '+r);if(r>m.lag)n++
  }
  return n/400
 }
 const kept=stuck(machines[1]),worn=stuck(machines[3])
 assert.ok(kept>.05&&kept<.16,'kept '+kept);assert.ok(worn>.13&&worn<.26,'worn '+worn);assert.ok(worn>kept)
 const a=new Board(machines[3],77),b=new Board(machines[3],77);a.drop(0,5);b.drop(0,5);assert.equal(a.lag,b.lag)
})
test('A worn machine is looser everywhere: rail backlash, cable give, finger play',()=>{
 const slop=id=>{
  const b=new Board(machines[id],37),c=b.claw
  let play=0
  for(let i=0;i<60;i++){b.update(step,1,0);play=Math.max(play,Math.hypot(c.px,c.pz))}
  for(let i=0;i<400;i++){b.update(step);play=Math.max(play,Math.hypot(c.px,c.pz))}
  return {play,g:b.m.rig}
 }
 const tight=slop(1),worn=slop(3)
 for(const r of [tight,worn])assert.ok(r.play>.8*r.g.play&&r.play<1.5*r.g.play+1e-6)
 assert.ok(worn.play>3*tight.play)
 assert.ok(worn.g.stretch>tight.g.stretch&&worn.g.clack>tight.g.clack)
 assert.ok(Math.max(...worn.g.bent.map(Math.abs))>Math.max(...tight.g.bent.map(Math.abs)))
})
test('The first coin: the claw waits beside the top prize, not dead centre, and the prize lies askew',()=>{
 for(const m of machines){
  const leans=[]
  for(let s=0;s<10;s++){
   const b=new Board(m,37+s*11),c=b.claw,t=b.pick({x:c.mx,z:c.mz},.5)
   assert.ok(t,m.name);const off=Math.hypot(t.x-c.mx,t.z-c.mz)/t.r
   // Limit switches may hold the claw back from a prize by the glass; otherwise it stands a little way off the middle.
   assert.ok(off>.04&&off<.5,m.name+' '+off);leans.push(Math.acos(Math.min(1,t.R[4])))
  }
  if(!m.box)assert.ok(leans.sort((a,b)=>a-b)[5]>.25,m.name+' top prize leans '+leans[5])
 }
})
test('A finger does not run through the edge of a box',()=>{
 const strip=[...pads.map(p=>[p[0],p[1]]),[.13,-.085]],o={},m=machines[2]
 let inside=0,all=0,worst=0
 for(let k=0;k<6;k++){
  const b=new Board(m,37+k*11);for(let i=0;i<60;i++)b.update(step)
  const t=b.toys[k*7%b.toys.length];b.aim(t.x+.1*t.r,t.z);for(let i=0;i<300;i++)b.update(step)
  b.drop(0,37+k)
  for(let n=0;n<3000&&b.phase!=='carry'&&b.phase!=='home';n++){
   b.update(step)
   if(b.phase!=='close'&&b.phase!=='lift')continue
   let d=0
   for(let i=0;i<3;i++)for(let j=0;j<pads.length;j++)for(let u=0;u<1;u+=.25){
    fingerPoint(b.claw,m,i,strip[j][0]+(strip[j+1][0]-strip[j][0])*u,strip[j][1]+(strip[j+1][1]-strip[j][1])*u,o)
    for(const q of b.toys)if(!q.out){const h=surface(q,o.x,o.y,o.z,1e-4);if(h)d=Math.max(d,h.depth)}
   }
   all++;if(d>.01)inside++;worst=Math.max(worst,d)
  }
 }
 // The centre line of the steel stays out of the card but for a knock or two.
 assert.ok(all>1000);assert.ok(inside/all<.05,'inside '+inside/all);assert.ok(worst<.1,'worst '+worst)
})
test('The dents still find their place in the doll shader',async()=>{
 const {readFile}=await import('node:fs/promises'),read=f=>readFile(new URL('../src/'+f,import.meta.url),'utf8')
 const anchor=(await read('dents.js')).match(/const anchor='([^']+)'/)[1]
 assert.ok((await read('toys.js')).includes(anchor),'src/toys.js no longer has the line the dents are inserted before')
})
test('A normal landing leans no more than footage shows, and some machines straighten up as the fingers close',()=>{
 let straighter=0
 for(const m of machines){
  const peak=[],end=[]
  for(let k=0;k<12;k++){
   const b=new Board(m,37+k*11),c=b.claw;for(let i=0;i<60;i++)b.update(step)
   const t=b.toys[k*7%b.toys.length];b.aim(t.x+.1*t.r*Math.cos(k*2.4),t.z+.1*t.r*Math.sin(k*2.4));for(let i=0;i<360;i++)b.update(step)
   // The plays where the lever sticks are left out: there the head is meant to lie down.
   b.drop(0,37+k);b.lag=m.lag
   let top=0,last=0
   for(let n=0;n<2500&&b.phase!=='lift'&&b.phase!=='aim';n++){b.update(step);if(b.phase==='close')last=c.lean;if(b.phase==='lower'||b.phase==='close')top=Math.max(top,c.lean)}
   peak.push(top);end.push(last)
  }
  const med=a=>a.sort((x,y)=>x-y)[6]
  const p=med(peak),e=med(end);assert.ok(p<.37,m.name+' leans '+p);if(e<p-.02)straighter++
 }
 assert.ok(straighter>=3,'straighter '+straighter)
})
test('The swing of a released stick dies down within a few seconds on every machine',()=>{
 for(const m of machines){
  const b=new Board(m,37),c=b.claw;for(let i=0;i<120;i++)b.update(step)
  for(let i=0;i<60;i++)b.update(step,1,0)
  const xs=[];for(let i=0;i<600;i++){b.update(step);xs.push(c.x-c.mx)}
  const rest=xs.slice(-240).reduce((a,v)=>a+v,0)/240,amp=(a,z)=>Math.max(...xs.slice(a*120,z*120).map(v=>Math.abs(v-rest)))
  assert.ok(amp(0,1)>.05*m.scale,m.name+' does not swing');assert.ok(amp(2.5,3.5)<.36*amp(0,1),m.name+' keeps swinging '+amp(2.5,3.5)/amp(0,1))
 }
})
// First swing after four tenths of a second of stick, in claw units.
const firstSwing=m=>{
 const b=new Board(m,37),c=b.claw,xs=[];for(let i=0;i<240;i++)b.update(step)
 for(let i=0;i<48;i++)b.update(step,1,0)
 for(let i=0;i<840;i++){b.update(step);xs.push((c.x-c.mx)/m.scale)}
 const rest=xs.slice(-240).reduce((a,v)=>a+v,0)/240;return Math.max(...xs.slice(0,120).map(v=>Math.abs(v-rest)))
}
test('Age shows in the swing and in the grip: an older machine swings wider, pulls less and pulls less evenly',()=>{
 const old=[...machines].sort((a,b)=>a.rig.years-b.rig.years),swing=old.map(firstSwing)
 // Two years against twelve: more than twice the swing. The young pair swings least, the old pair most.
 assert.ok(swing.at(-1)>2.2*swing[0],swing.map(v=>v.toFixed(2)).join(' '))
 assert.ok(Math.max(...swing.slice(0,2))<Math.min(...swing.slice(2)));assert.ok(Math.min(...swing.slice(4))>Math.max(...swing.slice(0,4)))
 for(let i=1;i<old.length;i++){
  const a=old[i-1],b=old[i],even=m=>m.grip[1]/m.grip[0]
  assert.ok(b.rig.coil/b.rig.volts<a.rig.coil/a.rig.volts);assert.ok(even(b)>even(a));assert.ok(b.rig.bind>a.rig.bind)
 }
 // The owners have not set any two machines alike.
 assert.equal(new Set(machines.map(m=>[m.rig.volts,m.rig.strong,m.rig.speed,m.grip[0]].join())).size,6)
 assert.equal(new Set(machines.map(m=>m.rig.speed)).size,6)
})
test('A head that comes down swinging closes with less force, and an old machine loses far more of it',()=>{
 // Mean pull while the fingers close, after three seconds of waiting and straight after the stick.
 const pull=(m,wait)=>{
  let sum=0,n=0
  for(let s=0;s<12;s++){
   const b=new Board(m,37+s*11);for(let i=0;i<240;i++)b.update(step)
   for(let i=0;i<48;i++)b.update(step,s%2?1:-1,0);for(let i=0;i<wait*120;i++)b.update(step)
   b.drop(0,s+1);b.lag=m.lag;while(b.phase!=='close')b.update(step);while(b.phase==='close'){b.update(step);sum+=b.pull/m.rig.coil;n++}
  }
  return sum/n
 }
 const loss=m=>pull(m,3)-pull(m,.1),worn=loss(machines[3]),kept=loss(machines[1])
 assert.ok(worn>.05,'worn '+worn);assert.ok(worn>2.5*Math.max(0,kept),'worn '+worn+' kept '+kept)
})
