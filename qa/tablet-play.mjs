// Exercise the actual touch controls, including in a production build without a QA hook.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('No isolated browser')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--mute-audio']})
try{
 const p=await browser.newPage({
  viewport:{width:1440,height:900},deviceScaleFactor:2,hasTouch:true,isMobile:true,
  userAgent:'Mozilla/5.0 (Linux; Android 14; Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36'
 })
 p.setDefaultTimeout(60000)
 const errors=[],models=new Set(),packs=new Set()
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||m.text().includes('Using original mesh indices'))errors.push(m.text().slice(0,160))})
 p.on('response',r=>{
  const path=new URL(r.url()).pathname
  if(r.status()>=400)errors.push([r.status(),path])
  if(path.endsWith('.glb')&&!path.startsWith('/cast/'))models.add(path)
  if(path.endsWith('.bin'))packs.add(path)
 })
 await p.addInitScript(()=>{
  window.starts=[];window.loss=0
  document.addEventListener('webglcontextlost',()=>loss++,true)
  const start=AudioBufferSourceNode.prototype.start,play=HTMLMediaElement.prototype.play
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.loop)starts.push(Math.round(this.buffer.duration*1000))
   return start.apply(this,args)
  }
  HTMLMediaElement.prototype.play=function(...args){
   window.music=this
   return play.apply(this,args)
  }
 })
 await p.goto(process.argv[2]||'http://127.0.0.1:5193/',{waitUntil:'networkidle'})
 const tap=s=>p.locator(s).tap()
 const wait=s=>p.waitForSelector(s,{state:'visible'})
 const preset=()=>p.locator('#quality span').textContent()
 const change=async expected=>{
  await tap('#quality')
  await p.waitForSelector('#loading',{state:'hidden'})
  assert.equal(await preset(),expected)
 }
 assert.equal(await preset(),'고화질')
 await tap('#start')
 await wait('[data-screen=hall] #enter')
 await p.waitForSelector('#loading',{state:'hidden'})
 await p.waitForFunction(()=>window.music?.currentTime>.3)
 for(let i=0;i<3;i++){
  const t=Date.now()
  await tap('#enter');await wait('[data-screen=machine] #drop')
  console.log('Tap to cabinet (including walk), ms',Date.now()-t)
  if(i===0){
   assert.equal(await preset(),'고화질')
   const state=()=>p.evaluate(()=>JSON.parse(localStorage['ppopgi-save-v1']))
   const original=await state()
   await change('저화질')
   assert.deepEqual(await state(),original)
   await tap('#drop');await wait('#timer')
   assert.ok(await p.locator('#quality').isDisabled())
   const at=await p.evaluate(()=>music.currentTime)
   await p.waitForTimeout(900)
   assert.ok(await p.evaluate(()=>music.paused&&starts.includes(3360)))
   await tap('#drop')
   await p.waitForFunction(()=>!music.paused&&starts.filter(n=>n===805).length===2)
   const after=await p.evaluate(()=>music.currentTime)
   console.log({at,after,loops:await p.evaluate(()=>starts)})
   assert.ok(after>=at-.1&&after<at+1.5)
   if(await p.locator('#hold').isVisible())await tap('#hold')
  }else{
   await p.setViewportSize(i===1?{width:900,height:1440}:{width:1440,height:900})
   await tap('#angle');await tap('#zoom')
   if(i===1)await change('고화질')
   for(const control of ['#angle','#zoom'])assert.equal(await p.locator(control).getAttribute('aria-pressed'),'true')
  }
  await tap('#back');await wait('[data-screen=hall] #enter')
 }
 assert.equal(await p.evaluate(()=>loss),0)
 assert.ok([...packs].some(path=>path.includes('/stock1')))
 assert.equal([...packs].some(path=>path.includes('/wardrobe')),!(await p.title()).includes('클래식'))
 for(const dir of ['/compact/','/prizes/'])assert.ok(Array.from(models).some(path=>path.startsWith(dir)))
 assert.deepEqual(errors,[])
 console.log('OK',models.size,'models, two settings, three entries, both orientations, zero context losses')
}finally{await browser.close()}
