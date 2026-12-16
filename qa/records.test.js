import test from 'node:test'
import assert from 'node:assert/strict'
import {canResume,readBest,saveBest,budgets} from '../src/records.js'
import {newGame} from '../src/sim.js'

test('A spent wallet only resumes if a prize can be sold',()=>{
 const g=newGame(10000)
 assert.equal(canResume(undefined),false)
 g.cash=500;assert.equal(canResume(g),true)
 g.cash=499;assert.equal(canResume(g),false)
 g.bag.push({price:700});assert.equal(canResume(g),true)
})
test('Keep a separate high-water mark including unsold prizes for each starting balance',()=>{
 const db=new Map([['ppopgiRecord','35000']])
 const store={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)}
 for(const start of budgets){
  assert.equal(readBest(store,start),null)
  const g=newGame(start)
  assert.equal(saveBest(store,g),0)
  g.bag.push({price:start/10})
  assert.equal(saveBest(store,g),start/10)
  g.cash+=g.bag.pop().price
  assert.equal(saveBest(store,g),start/10)
  g.cash=0
  assert.equal(saveBest(store,g),start/10)
  assert.equal(saveBest(store,newGame(start)),start/10)
 }
 assert.deepEqual(budgets.map(n=>readBest(store,n)),[1000,5000,10000])
 assert.equal(db.get('ppopgiRecord'),'35000')
})
