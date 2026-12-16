import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
if(!spawn[Symbol.for('codex.isolatedChromium')])throw Error('Isolated input session unavailable')
const target=process.argv[2]||'http://127.0.0.1:5193/'
const dev=/127\.0\.0\.1:(5193|5184)/.test(target)
const classic=process.argv.includes('--classic')
const errors=[]
for(const mobile of [false,true]){
 const profile=await mkdtemp(path.join(tmpdir(),'ppopgi-controls-'))
 let c
 try{
 c=await chromium.launchPersistentContext(profile,{
  channel:'chrome',headless:true,
  args:process.argv.includes('cpu')?['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']:['--enable-gpu','--ignore-gpu-blocklist'],
  viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1
 })
 const p=c.pages()[0]||await c.newPage()
 p.setDefaultTimeout(65000)
 const press=async s=>{const a=p.locator(s);return mobile?a.tap():a.click()}
 const wait=async s=>p.waitForSelector(s,{state:'visible'})
 const until=async f=>p.waitForFunction(f)
 const data=async()=>await p.evaluate(()=>JSON.parse(localStorage.getItem('ppopgi-save-v1')))
 const advance=async t=>p.evaluate(t=>window.__qaHook.step(t),t)
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(classic&&new URL(r.url()).pathname.startsWith('/cast/'))errors.push('Unexpected cast request')})
 p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),new URL(r.url()).pathname])})
 await p.goto(target,{waitUntil:'networkidle'})
 console.log(mobile?'touch':'desktop','ready')
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true)
 assert.equal((await p.title()).includes('클래식'),classic)
 await press('#help');await wait('#modal[open]');await press('.exit')
 // Two intentional taps, outside the double-tap suppression interval.
 const toggleTwice=async selector=>{
  await press(selector)
  if(mobile)await p.waitForTimeout(320)
  await press(selector)
 }
 await toggleTwice('#sound')
 await press('#album');await wait('.album[open]')
 assert.equal(await p.locator('.dolls li').count(),15)
 await press('[data-tier="1000"]')
 assert.equal(await p.locator('.dolls li').count(),18)
 if(mobile){
  const session=await c.newCDPSession(p)
  const swipe=(type,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:y?[{x:160,y}]:[]})
  await swipe('touchStart',665)
  for(let y=630;y>175;y-=35)await swipe('touchMove',y)
  await swipe('touchEnd')
  await until(()=>document.querySelector('.dolls li:last-child').getBoundingClientRect().bottom<=document.querySelector('.sheet').getBoundingClientRect().bottom+1)
  await session.detach()
  await press('[data-tier="500"]')
  assert.equal(await p.locator('.sheet').evaluate(s=>s.scrollTop),0)
 }
 await press('.exit')
 const amount=mobile?50000:100000
 await press('[data-cash="'+amount+'"]')
 if(dev)await p.evaluate(()=>{Date.now=()=>39;window.__qaHook.freeze(true)})
 await press('#start')
 await wait('[data-screen=hall] #enter')
 if(dev){
  await advance(.1)
  assert.deepEqual(await p.evaluate(()=>[__qaHook.view.actor.p.name,...__qaHook.view.guests.map(g=>g.body.p.name)]),classic?['beanie','mint','rose']:['gemhwang','chatjip','claude'])
 }
 assert.equal((await data()).cash,amount)
 if(dev){
  if(!mobile){
   await p.keyboard.down('ArrowUp');await advance(.3);await p.keyboard.up('ArrowUp')
   const dz=await p.evaluate(()=>window.__qaHook.stats.pos.z)
   assert.ok(dz<2)
  }else{
   const pos=await p.locator('#stick').boundingBox()
   await p.touchscreen.tap(pos.x+pos.width*.88,pos.y+pos.height*.5)
  }
 }
 if(mobile)await p.touchscreen.tap(133,330)
 else await p.keyboard.press('e')
 if(dev)await advance(2.4)
 await wait('[data-screen=machine] #drop')
 if(dev)await advance(.2)
 const before=await data()
 assert.ok(before.boards[1])
 console.log('entered',Object.keys(before.boards))
 await toggleTwice('#zoom');await toggleTwice('#angle')
 if(dev)await advance(.1)
 const action=()=>mobile?press('#drop'):p.keyboard.press('Space')
 const label=()=>p.locator('#drop span').textContent()
 assert.equal(await label(),'동전 넣기')
 assert.equal(await p.locator('#modes').count(),0)
 assert.equal(await p.locator('#timer').isVisible(),false)
 const trolley=()=>p.evaluate(()=>[__qaHook.b.claw.mx,__qaHook.b.claw.mz])
 if(dev){
  const parked=await trolley()
  await p.keyboard.down('ArrowRight');await advance(.4);await p.keyboard.up('ArrowRight')
  assert.deepEqual(await trolley(),parked)
 }
 await action()
 assert.equal(await label(),'뽑기')
 assert.equal(await p.locator('#seconds').textContent(),'20')
 assert.equal(await p.locator('#timer').isVisible(),true)
 assert.equal((await data()).cash,amount-1000)
 assert.equal((await data()).plays,1)
 for(const id of ['back','refill','album','bag','help'])assert.equal(await p.locator('#'+id).isDisabled(),true)
 if(dev){
  await p.evaluate(()=>document.querySelector('#drop').click())
  await p.keyboard.press('Escape')
  await p.keyboard.press('4')
  const initial=await trolley()
  if(mobile)await p.touchscreen.tap(225,425)
  else await p.mouse.click(820,500)
  await advance(.4)
  assert.deepEqual(await trolley(),initial)
  assert.equal(await p.evaluate(()=>__qaHook.b.target),null)
  assert.equal(await label(),'뽑기')
  // The browser's touch deduplication uses wall time, independently of the test clock.
  if(mobile)await p.waitForTimeout(320)
 }else await p.waitForTimeout(410)
 await action()
 assert.equal(await p.locator('#drop').isDisabled(),true)
 assert.equal(await p.locator('#timer').isVisible(),false)
 if(dev){
  assert.equal(await p.evaluate(()=>__qaHook.b.mode),0)
  await p.keyboard.down('ArrowLeft')
  await advance(2.4)
  await p.keyboard.press('Space')
  await advance(7)
  await p.keyboard.up('ArrowLeft')
 }else await until(()=>document.querySelector('#modal').open||document.querySelector('#drop').dataset.state==='coin')
 let result=await data()
 assert.equal(result.cash,amount-1000)
 assert.equal(result.plays,1)
 console.log('round',result.won,result.bag.length)
 if(dev)assert.equal(result.won,1)
 if(result.won){
  assert.equal(result.collection[result.bag[0].k],1)
  await press('#hold');await press('#bag')
  await press('#sellall');assert.equal((await data()).cash,result.cash+result.bag.reduce((v,b)=>v+b.price,0))
 }
 if(dev){
  await press('#album')
  assert.equal(await p.locator('[data-tier="1000"]').getAttribute('aria-pressed'),'true')
  assert.equal(await p.locator('.dolls .owned').count(),1)
  assert.equal(await p.locator('.milestone .reached').count(),1)
  await press('.exit')
  const [x]=await trolley()
  await action()
  if(mobile){
   const r=await p.locator('#stick').boundingBox()
   const session=await c.newCDPSession(p)
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width*.92,y:r.y+r.height*.5}]})
   await advance(.4)
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   await session.detach()
  }else{
   await p.keyboard.down('ArrowRight');await advance(.4);await p.keyboard.up('ArrowRight')
  }
  assert.ok((await trolley())[0]>x+.1)
  await advance(14.6)
  assert.equal(await p.locator('#seconds').textContent(),'5')
  await advance(4.98)
  assert.equal(await label(),'뽑기')
  await advance(.03)
  assert.equal(await p.evaluate(()=>__qaHook.b.phase),'seek')
  assert.equal(await p.locator('#timer').isVisible(),false)
  await advance(10)
  if(await p.locator('#hold').count()&&await p.locator('#hold').isVisible())await press('#cashout')
  assert.equal((await data()).plays,2)
 }
 await press('#back');await wait('[data-screen=hall]')
 if(dev){
  await advance(.2)
  if(mobile){
   // Hold the stick on the walkable aisle, then release and ensure the avatar stops.
   const r=await p.locator('#stick').boundingBox()
   const oldPos=await p.evaluate(()=>window.__qaHook.stats.pos.x)
   const session=await c.newCDPSession(p)
   const finger=async(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points})
   const touch=(t)=>[{x:r.x+r.width*t,y:r.y+r.height*.5}]
   await finger('touchStart',touch(.5));await finger('touchMove',touch(.88))
   await advance(.46);await finger('touchEnd',[])
   const moved=await p.evaluate(()=>window.__qaHook.stats.pos.x)
   assert.ok(moved>oldPos+1)
   await advance(.24);assert.equal(await p.evaluate(()=>window.__qaHook.stats.pos.x),moved)
   await session.detach()
  }
  for(const i of [0,2,3,4,5]){
   await p.evaluate(async id=>await __qaHook.open(id),i)
   await wait('[data-screen=machine] #drop')
   const cash=(await data()).cash
   await press('#drop');await advance(.5)
   if(mobile)await p.waitForTimeout(320)
   assert.equal((await data()).cash,cash-(i===0||i===3?500:1000))
   await press('#drop');await advance(10)
   if(await p.locator('#hold').isVisible())await press('#cashout')
   assert.equal((await data()).plays,1)
   await press('#back')
  }
 }
 const retained=await data()
 await p.reload({waitUntil:'networkidle'})
 assert.equal((await p.locator('#start').innerText()).trim(),'이어하기')
 await press('#start');await wait('[data-screen=hall] #enter')
 assert.equal((await data()).cash,retained.cash)
 await press('#back');await press('#new');await press('#reset');await wait('.options')
 assert.equal(await p.locator('[data-cash="10000"]').isVisible(),true)
 await press('#start');await wait('[data-screen=hall] #enter')
 assert.deepEqual((await data()).collection,retained.collection)
 assert.equal((await data()).bag.length,0)
 if(dev){
  const initial=await p.evaluate(()=>__qaHook.view.guests.map(g=>g.pos))
  await advance(16)
  const changed=await p.evaluate(()=>__qaHook.view.guests.map(g=>g.pos))
  assert.ok(changed.every((g,i)=>Math.hypot(g.x-initial[i].x,g.z-initial[i].z)>.1))
 }
 console.log('OK',mobile?'mobile':'desktop')
 }finally{if(c)await c.close();await rm(profile,{recursive:true,force:true});console.log({errors})}
}
assert.deepEqual(errors,[])
