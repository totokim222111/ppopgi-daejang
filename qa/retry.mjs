// Drive a deterministic final paid attempt in an isolated browser profile.
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import {newGame,Board,machines} from '../src/sim.js'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('No isolated browser')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
const target=process.argv[2]||'http://127.0.0.1:5193/'
try{
 const errors=[]
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
 await p.addInitScript(()=>{
  const data=sessionStorage.getItem('restore')
  if(data){
   localStorage.setItem('ppopgi-save-v1',data)
   sessionStorage.removeItem('restore')
  }
 })
 await p.goto(target,{waitUntil:'networkidle'})
 const tap=s=>p.locator(s).tap()
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('ppopgi-save-v1')))
 // Leave one prize in a far corner for a guaranteed final miss. Empty cabinets refill for free.
 const fixture=new Board(machines[1],39).serialize().toys[0]
 const single=[{...fixture,x:1.62,y:fixture.b,z:-1.12,rx:0,ry:0,rz:0}]
 const restore=async(start,cash,toys=single)=>{
  const g={...newGame(start,39),cash,plays:9,won:2,collection:{kirby:2},boards:{1:{turn:3,v:2,toys}}}
  await p.evaluate(g=>{
   localStorage.ppopgiRecord='8500'
   sessionStorage.setItem('restore',JSON.stringify(g))
  },g)
  await p.reload({waitUntil:'networkidle'})
 }
 await restore(10000,0)
 await tap('[data-cash="50000"]')
 await tap('#start')
 await p.waitForSelector('[data-screen=hall]')
 assert.equal((await read()).cash,50000)
 assert.equal((await read()).plays,0)
 console.log('Spent old save starts cleanly')
 await restore(10000,12500)
 await restore(100000,101300)
 await tap('#records')
 for(const [amt,expected] of [[10000,'2,500원'],[50000,'0원'],[100000,'1,300원']]){
  assert.equal(await p.locator('[data-budget="'+amt+'"] td').textContent(),expected)
 }
 assert.match(await p.locator('.previous').textContent(),/8,500/)
 await tap('.exit')
 const before=await p.locator('#sound').getAttribute('aria-label')
 await tap('#sound');await tap('#sound')
 assert.notEqual(await p.locator('#sound').getAttribute('aria-label'),before)
 const input=await p.evaluate(()=>{
  const el=document.querySelector('[aria-pressed=true]')
  const blocked=['gesturestart','dblclick','selectstart','contextmenu','dragstart'].every(name=>!el.dispatchEvent(new Event(name,{bubbles:true,cancelable:true})))
  return [visualViewport.scale,getComputedStyle(el).userSelect,getComputedStyle(el).outlineStyle,blocked]
 })
 assert.deepEqual(input,[1,'none','none',true])
 console.log('Personal records, reload, old record, double taps and default gestures OK')
 await restore(50000,1000)
 const dev=await p.evaluate(()=>!!window.__qaHook)
 const advance=async n=>{if(dev)await p.evaluate(n=>__qaHook.step(n),n)}
 if(dev)await p.evaluate(()=>__qaHook.freeze(true))
 await tap('#start');await p.waitForSelector('[data-screen=hall]')
 await tap('#enter');await advance(2.4)
 await p.waitForSelector('[data-screen=machine]')
 assert.equal(await p.locator('#toast').isVisible(),false)
 await tap('#drop')
 assert.equal(await p.locator('#refill').isDisabled(),true)
 assert.equal(await p.locator('#drop span').textContent(),'뽑기')
 assert.equal(await p.locator('#cash').textContent(),'0원')
 assert.equal(await p.locator('#timer').isVisible(),true)
 // Use the timeout here, including a real countdown on the deployed sites.
 await advance(20)
 await p.waitForSelector('#drop:disabled',{timeout:30000})
 await advance(11)
 await p.waitForSelector('#retry',{timeout:50000})
 await tap('#retry');await p.waitForSelector('[data-screen=hall]')
 const game=await read()
 assert.deepEqual([game.start,game.cash,game.plays,game.won,game.bag.length,game.collection.kirby],[50000,50000,0,0,0,2])
 assert.deepEqual(game.boards,{})
 await p.reload({waitUntil:'networkidle'})
 assert.equal((await read()).cash,50000)
 assert.equal((await p.locator('#start span').textContent()),'이어하기')
 assert.deepEqual(errors,[])
 console.log('Last coin -> game over -> immediate fresh 50,000 won game -> reload OK')
 await restore(10000,7500,[])
 if(dev)await p.evaluate(()=>__qaHook.freeze(true))
 await tap('#start');await p.waitForSelector('[data-screen=hall]')
 await tap('#enter');await advance(2.4)
 await p.waitForSelector('[data-screen=machine]')
 assert.equal(await p.locator('#drop small').textContent(),'무료')
 await tap('#drop')
 const filled=await read()
 assert.ok(filled.boards[1].toys.length>10)
 assert.equal(filled.boards[1].refills,1)
 assert.equal(filled.cash,7500)
 assert.equal(filled.plays,9)
 await tap('#refill');await tap('#cancel-refill')
 assert.deepEqual((await read()).boards,filled.boards)
 await p.waitForTimeout(320)
 await tap('#refill');await tap('#confirm-refill')
 const mixed=await read()
 assert.equal(mixed.boards[1].refills,2)
 assert.notDeepEqual(mixed.boards[1].toys,filled.boards[1].toys)
 assert.equal(mixed.boards[1].turn,3)
 assert.deepEqual({...mixed,boards:null},{...filled,boards:null})
 await p.reload({waitUntil:'networkidle'})
 assert.deepEqual((await read()).boards,mixed.boards)
 assert.deepEqual(errors,[])
 console.log('Empty cabinet, free restock, cancel, confirm and persistence OK')
}finally{await browser.close()}
