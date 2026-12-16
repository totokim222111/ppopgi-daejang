import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {albums,catalog,collect,portrait,progress,upgradeSave} from '../src/catalog.js'
import {machines,newGame,prize,net,Board} from '../src/sim.js'
import {proxies} from '../src/proxies.js'

test('Each collectible is playable in 3D, listed once and belongs to its advertised price tier',()=>{
 const all=Object.keys(catalog)
 assert.equal(all.length,33)
 assert.deepEqual(Object.keys(proxies).sort(),all.sort())
 assert.deepEqual([...albums[500],...albums[1000]].sort(),all)
 for(const k of all){
  assert.ok(existsSync('public/prizes/'+k+'.glb'));assert.ok(existsSync('public'+portrait(k)))
  assert.ok(machines.some(m=>!m.box&&m.pool.includes(k)))
  assert.ok(proxies[k].size.every(v=>v>0))
 }
 for(const m of machines){
  assert.ok(m.pool.every(k=>albums[m.cost].includes(k)))
  assert.ok(new Board(m,39).toys.every(t=>m.pool.includes(t.k)))
 }
})
test('Direct sale, repeat wins, limited editions and mystery boxes share lifetime progress by kind',()=>{
 const counts={},g=newGame(10000),m=machines[1]
 const first=prize(m,'mario')
 g.bag.push(first)
 assert.equal(collect(counts,first),'1종 달성!')
 g.cash+=g.bag.pop().price
 assert.equal(collect(counts,prize(machines[2],'mario',true)),'')
 assert.equal(counts.mario,2);assert.equal(progress(counts,1000).found,1)
 assert.equal(progress(counts,500).found,0)
 for(const cost of [500,1000]){
  for(const k of albums[cost]){
   if(counts[k])continue
   const item=prize(machines.find(m=>m.pool.includes(k)),k)
   const text=collect(counts,item)
   const {found,goals,total}=progress(counts,cost)
   assert.equal(text,found===total?'모두 수집!':goals.includes(found)?found+'종 달성!':'첫 수집')
  }
  assert.equal(progress(counts,cost).next,undefined)
 }
})
test('Legacy board replacement pays the bag exactly once without granting unrelated unlocks',()=>{
 const g=newGame(50000)
 g.bag.push({k:'bear',price:3400},{k:'cat',price:2400})
 g.boards[1]={turn:4,toys:[{k:'duck'}]}
 g.boards[2]=new Board(machines[2],37).serialize()
 const before=net(g)
 assert.equal(upgradeSave(g),5800);assert.equal(net(g),before)
 assert.equal(g.cash,55800);assert.equal(g.bag.length,0)
 assert.ok(!g.boards[1]);assert.ok(g.boards[2])
 assert.deepEqual(g.collection,{})
 assert.equal(upgradeSave(g),0);assert.equal(g.cash,55800)
})
