import test from 'node:test'
import assert from 'node:assert/strict'
import {Board, machines, step, goal, prize} from '../src/sim.js'
import {stage, play} from './scenes.mjs'
test('Each finger stops where its own pad meets the prize',()=>{
 // Closure of the three fingers some way into the lift, once the head is off the floor.
 function close(toys,dx=0,at=.35){
  const b=stage(1,37,toys),t=b.toys[0]
  b.aim((t?t.x:0)+dx,t?t.z:0);for(let i=0;i<300;i++)b.update(step)
  b.drop(0,37);b.hold=.9
  for(let i=0;i<3600&&!(b.phase==='lift'&&b.t>=at);i++)b.update(step)
  assert.equal(b.phase,'lift')
  return [...b.claw.f]
 }
 const early=close([]),empty=close([],0,.75),otter=close([['rakko',0,0]]),sleeper=close([['snorlax',0,0]]),side=close([['rakko',0,0]],.2)
 // Standing on its own fingertips on a bare floor the coil has the head to push up, so it is still closing as it leaves.
 assert.ok(Math.max(...early)<.9&&Math.min(...early)>.5)
 // Nothing in the way: all three reach their stops, apart only by how far each finger is bent.
 const bent=b=>Math.max(...b)-Math.min(...b)
 assert.ok(Math.min(...empty)>.9);assert.ok(bent(empty)<bent(machines[1].rig.bent)+.01)
 // A prize in the middle holds every finger short of its stop, a broader one sooner.
 assert.ok(Math.max(...otter)<Math.min(...empty)-.1)
 assert.ok(Math.max(...sleeper)<Math.min(...otter))
 // Off to one side the fingers close by different amounts.
 assert.ok(Math.max(...side)-Math.min(...side)>.02)
})
test('The mini claw is a smaller machine, not a zoomed one',()=>{
 const reach=m=>{const b=new Board(m,37);return {span:b.m.scale,g:b.m.g,toy:b.toys[0].r}}
 const mini=reach(machines[0]),big=reach(machines[1])
 assert.ok(mini.span<.7*big.span+.01);assert.ok(mini.toy<.75*big.toy)
 // Same 9.81 m/s2 seen at a smaller scale: the small machine swings and falls faster on screen.
 assert.ok(Math.abs(mini.g*machines[0].unit-9.81)<1e-9&&Math.abs(big.g*machines[1].unit-9.81)<1e-9)
 assert.ok(mini.g>1.4*big.g)
})
test('Dragging, striking and swinging move the pile by contact alone',()=>{
 for(const mode of [1,2,3]){
  const b=stage(1,37,[['rakko',-.2,.3],['snorlax',.45,.3]]),t=b.toys[0],x0=t.x,z0=t.z
  const log=play(b,{x:t.x+(mode===1?0:.25),z:t.z-(mode===1?0:.05),mode,hold:.9})
  assert.ok(log.begun>0,'mode '+mode+' touched a prize')
  assert.ok(Math.hypot(t.x-x0,t.z-z0)>.05||t.out,'mode '+mode+' moved it')
  assert.equal(log.begun,log.ended)
 }
})
test('A simultaneous prize is paid once per toy and cannot return on reload',()=>{
 const b=new Board(machines[0],37)
 b.toys.length=0
 b.spawn('usagi',goal.x,1.3,goal.z);b.spawn('rakko',goal.x,2.08,goal.z)
 for(let i=0;i<300;i++)b.physics(step,false)
 assert.deepEqual(b.wins.map(a=>a.k),['usagi','rakko'])
 const loaded=new Board(machines[0],37,b.serialize())
 assert.equal(loaded.toys.length,0)
 assert.equal(loaded.wins.length,0)
 loaded.drop(0,37)
 for(let i=0;i<1800&&loaded.phase!=='aim';i++)loaded.update(step)
 assert.equal(loaded.wins.length,0)
 assert.ok(loaded.toys.length>=4)
})
test('Secret and limited prizes have independent sale values',()=>{
 for(const m of machines){
   assert.ok(prize(m,'usagi',true).price>prize(m,'usagi').price)
   assert.ok(prize(m,'bowser').price>prize(m,'toad').price)
 }
})
