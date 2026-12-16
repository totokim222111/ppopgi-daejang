import test from 'node:test'
import assert from 'node:assert/strict'
import {Board,machines,step} from '../src/sim.js'

test('refilling a cabinet changes the pile and preserves paid turns across saves',()=>{
 for(const m of machines){
  const b=new Board(m,123)
  b.turn=7
  const fresh=b.restock(),saved=fresh.serialize()
  assert.equal(saved.turn,7)
  assert.equal(saved.refills,1)
  assert.notDeepEqual(saved.toys,b.serialize().toys)
  const resumed=new Board(m,123,saved)
  assert.deepEqual(resumed.serialize(),saved)
  assert.equal(resumed.restock().refills,2)
  resumed.drop(0,123);b.drop(0,123)
  assert.equal(resumed.hold,b.hold)
  assert.equal(resumed.backoff,b.backoff)
  assert.equal(resumed.restock(),null)
 }
})

test('the fingers ease open at rest before travel, with both a slip and a successful carry',()=>{
 for(const [seed,delivered] of [[3456796,false],[4691366,true]]){
  const b=new Board(machines[1],seed)
  const [target]=b.toys.filter(o=>Math.abs(o.x)<=b.lim.x&&Math.abs(o.z)<=b.lim.z).sort((a,b)=>b.y-a.y)
  b.aim(target.x,target.z)
  for(let k=0;k<340;k++)b.update(step)
  b.drop(0,seed)
  const c=b.claw,mean=()=>c.f.reduce((a,b)=>a+b)/3
  let peak,carrying=false
  for(let k=0;k<3000&&b.phase!=='aim';k++){
   b.update(step)
   if(b.phase==='lift'&&b.topped){
    peak??={k,f:mean(),x:c.mx,z:c.mz,toy:b.held}
    assert.equal(c.mx,peak.x)
    assert.equal(c.mz,peak.z)
   }
   if(b.phase==='carry'&&!carrying){
    assert.ok((k-peak.k)*step>=.28)
    assert.ok(mean()<peak.f-.1)
    carrying=true
   }
  }
  assert.equal(b.phase,'aim')
  assert.ok(carrying)
  assert.equal(!!peak.toy.out,delivered)
 }
})
