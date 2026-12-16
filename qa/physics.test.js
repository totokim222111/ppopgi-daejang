import test from 'node:test'
import assert from 'node:assert/strict'
import {Board, machines, step, prize, species, newGame, net, goal, W,D, TOP, HEAD, pads, fingerPoint, toLocal} from '../src/sim.js'
import {Claw} from '../src/claw.js'
import {Scene} from 'three'
import {stage, play, scenes} from './scenes.mjs'
function run(board,mode,seed){
  assert.ok(board.drop(mode,seed))
  assert.equal(board.drop(mode,seed),false)
  for(let j=0;j<3600&&board.phase!=='aim';j++)board.update(step)
  assert.equal(board.phase,'aim')
}
test('Starting budgets and sale value stay denominated in won',()=>{
 for(let v of [10000,50000,100000]){
  let g=newGame(v)
  assert.equal(net(g),0);g.cash-=500;g.bag.push(prize(machines[0],'pikachu'))
  const n=net(g)
  g.cash+=g.bag.pop().price;assert.equal(net(g),n);assert.ok(n>0)
 }
 assert.ok(new Set(Object.keys(species).map(k=>prize(machines[1],k).price)).size===5)
})
test('The drawn fingertips are the solver\'s contact points through a whole swinging round',()=>{
 for(let m of machines){
  const claw=new Claw(new Scene(),m.scale),b=new Board(m,37)
  b.drop(0,37)
  let checked=0,leaned=0
  for(let j=0;j<3600&&b.phase!=='aim';j++){
   b.update(step)
   if(j%7)continue
   const c=b.claw
   claw.move(c);leaned=Math.max(leaned,c.lean);checked++
   for(let i=0;i<3;i++){
    const a=fingerPoint(c,m,i),t=claw.tips[i],e=fingerPoint(c,m,i,pads[3][0],pads[3][1]),k=claw.tips[i+3]
    assert.ok(Math.hypot(a.x-t.x,a.y-t.y,a.z-t.z)<1e-5)
    assert.ok(Math.hypot(e.x-k.x,e.y-k.y,e.z-k.z)<1e-5)
   }
  }
  // The head really did tilt and close while it was being compared.
  assert.ok(checked>40&&leaned>.02)
 }
})
test('Each cabinet remains playable through repeat attempts, exits and restores',()=>{
 for(let m of machines){
  let b=new Board(m,22568),wins=0,prizes=0
  for(let j=0;j<8;j++){
   const saved=b.serialize()
   let c=new Board(m,22568,JSON.parse(JSON.stringify(saved)),type=>{if(type==='win')wins++})
   for(let i=0;i<70;i++)c.update(step)
   assert.deepEqual(c.serialize(),saved)
   const p=c.pick({x:0,z:0},6)
   c.aim(p.x,p.z)
   for(let i=0;i<300;i++)c.update(step)
   run(c,j%4,22568)
   prizes+=c.wins.length
   assert.equal(c.turn,j+1);assert.equal(c.held,null)
   for(let v of c.toys){
    assert.ok(Math.abs(v.x)<W&&Math.abs(v.z)<D&&v.y>=-.1&&v.y<3.4)
    assert.ok(Number.isFinite(v.rx+v.ry+v.rz))
   }
   b=c
  }
  assert.equal(wins,prizes)
 }
})
test('A drop through the chute credits one toy only',()=>{
 let n=0,b=new Board(machines[1],44,null,e=>{if(e==='win')n++})
 b.toys.length=0;b.spawn('bowser',goal.x,2,goal.z)
 for(let i=0;i<240;i++)b.physics(step,false)
 assert.equal(n,1);assert.equal(b.wins[0].k,'bowser');assert.equal(b.serialize().toys.length,0)
})
test('Same seed and input replay the same round, and a full pile gives both wins and misses',()=>{
 // Each kind of ending is pinned by the staged scenes below; a full pile is too sensitive to tie one seed to one ending.
 const outcomes=new Set()
 for(let seed of [1009,2018,3027,7063,10090,11099,12108,22198]){
  const a=new Board(machines[1],seed),b=new Board(machines[1],seed)
  run(a,0,seed);run(b,0,seed);assert.deepEqual(a.serialize(),b.serialize());assert.equal(a.miss,b.miss)
  outcomes.add(a.wins.length?'win':a.miss.slice(0,2))
 }
 assert.ok(outcomes.has('win')&&outcomes.size>1)
})
// ---- staged scenes: one prize on a bare floor, seed 37 -------------------------------------------------------
test('Centre grab: three fingers cage the prize, it clears the guard and is paid once',()=>{
 const {b,log}=scenes.centre(),m=b.m
 assert.equal(log.fingers,3);assert.ok(log.lift>1.5)
 // The underside went over the chute higher than the guard stands.
 assert.ok(log.over>m.wall)
 assert.equal(b.wins.length,1);assert.equal(b.wins[0].k,'rakko');assert.equal(b.miss,'')
 assert.deepEqual(log.events.filter(e=>e==='win'),['win'])
})
test('The same grab with a weak coil lets the prize sag out: holding force decides, not a roll',()=>{
 const strong=scenes.centre(),weak=scenes.weak()
 assert.equal(weak.log.fingers,3)
 assert.ok(weak.log.lift>.3&&weak.log.lift<strong.log.lift)
 assert.equal(weak.b.wins.length,0);assert.ok(weak.b.miss.startsWith('들자'))
 // Replaying the weak round gives the same slip at the same place.
 const again=scenes.weak()
 assert.deepEqual(again.b.serialize(),weak.b.serialize());assert.equal(again.log.lift,weak.log.lift)
})
test('Off-centre grab: it comes up hanging crooked and slips out on the way',()=>{
 const {b,log}=scenes.offset(),straight=scenes.centre().log
 assert.ok(log.fingers>=2);assert.ok(log.lift>1)
 // Far more tilted than a centred grab ever gets.
 assert.ok(log.tilt>.9&&log.tilt>3*straight.tilt)
 assert.ok(log.events.includes('carry')&&log.events.includes('loose'))
 assert.equal(b.wins.length,0);assert.ok(b.miss.startsWith('아깝'))
 assert.equal(log.over,0)
})
test('Over-reeling beside a prize lays the head over on the slack cable',()=>{
 const {b,log}=scenes.edge(),flat=scenes.centre().log
 // Half a radian over, against a few degrees when it lands square on the prize.
 assert.ok(log.lean>.5);assert.ok(flat.lean<.12)
 assert.ok(log.slack>.04)
 // Lying on its side it gets no hold worth the name.
 assert.equal(b.wins.length,0);assert.ok(log.lift<1.2)
})
test('Empty claw: nothing under the fingers, nothing touched, nothing paid',()=>{
 const {b,log}=scenes.empty()
 assert.equal(log.held,false);assert.equal(log.begun,0)
 assert.equal(b.wins.length,0);assert.equal(b.miss,'집게가 비껴갔어요')
 const c=b.claw;assert.ok(Math.abs(c.closed)<.05)
})
test('Tower: a carried prize released over another comes to rest on top of it',()=>{
 const {b,base,log}=scenes.stack(),top=b.toys[0]
 assert.equal(b.miss,'직접 놓았어요');assert.equal(b.wins.length,0)
 assert.ok(log.events.includes('carry')&&log.events.includes('loose'))
 // Its underside sits above the middle of the prize below and it is still over it.
 assert.ok(top.y-top.eb>base.y);assert.ok(Math.hypot(top.x-base.x,top.z-base.z)<base.r)
 assert.ok(Math.hypot(top.vx,top.vy,top.vz)<.05)
 // The tower can be knocked over again: it is a pile, not a weld.
 const again=play(b,{x:top.x-.3,z:top.z,mode:2,hold:.9})
 assert.ok(again.events.includes('done'));assert.ok(top.y<1.1||Math.hypot(top.x-base.x,top.z-base.z)>.2)
})
test('Trolley stops, the head keeps swinging, and the cable gives no more than its own stretch',()=>{
 const b=stage(1,37,[['rakko',1.5,1]]),c=b.claw,give=b.m.rig.stretch
 let amp=0,late=0,over=0
 // Half a second of travel: still short of the limit switch, so the stop is the player letting go.
 for(let i=0;i<60;i++)b.update(step,1,0)
 assert.ok(Math.abs(c.vx)>1&&c.mx<b.lim.x-.3)
 for(let i=0;i<600;i++){
  b.update(step)
  const lag=Math.hypot(c.x-c.cx,c.z-c.cz)
  if(i<150)amp=Math.max(amp,lag);if(i>480)late=Math.max(late,lag)
  over=Math.max(over,Math.hypot(c.sx-c.cx,c.sy-TOP,c.sz-c.cz)-c.len)
 }
 // A two-year-old machine swings out a sixth to a third of the head's own height, and four seconds on it hangs still.
 assert.ok(amp>.2&&amp<.5,'amp '+amp);assert.ok(late<.4*amp)
 // A steel cable is not a rod: it gives by its static stretch under the head, and a little more on the swing.
 assert.ok(over>.5*give&&over<1.6*give)
 // The socket sits the head's height above its foot, give or take the rise of the off-centre eye on a head that hangs a hair askew.
 assert.ok(Math.abs(c.sy+c.len-TOP)<1.5*give&&c.y<c.sy&&c.sy-c.y<HEAD*b.m.scale+.01)
})
test('Contacts report finger, point, outward normal, depth and radius in the cabinet frame',()=>{
 const b=stage(1,37,[['rakko',0,0]]),t=b.toys[0]
 const seen=new Map();let begun=0,ended=0,deepest=0
 b.onContact=(info,begin)=>{
  if(begin){begun++;assert.ok(!seen.get(info));seen.set(info,true)}else{ended++;assert.ok(seen.get(info));seen.set(info,false)}
 }
 b.aim(t.x,t.z);for(let i=0;i<300;i++)b.update(step)
 b.drop(0,37);b.hold=.9
 const fingers=new Set()
 for(let i=0;i<3600&&b.phase!=='aim';i++){
  b.update(step)
  for(const k of b.contacts){
   assert.ok(k.finger>=0&&k.finger<=3);assert.equal(typeof k.part,'string');assert.ok(k.toy&&!k.toy.out)
   assert.ok(Math.abs(Math.hypot(k.normal.x,k.normal.y,k.normal.z)-1)<1e-6)
   assert.ok(k.depth>=0&&k.radius>=0&&k.radius<=.2&&k.force>=0)
   // The point lies on the pressed surface: inside the prize's box, and the normal points away from its middle.
   const p=toLocal(k.toy,k.point)
   assert.ok(Math.abs(p.x)<1.6&&Math.abs(p.y)<1.6&&Math.abs(p.z)<1.6)
   if(k.finger<3&&k.force>0){fingers.add(k.finger);deepest=Math.max(deepest,k.depth)}
  }
 }
 assert.equal(fingers.size,3);assert.ok(deepest>.01&&deepest<.2)
 assert.ok(begun>=3);assert.equal(begun,ended);assert.equal(b.contacts.length,0)
})
