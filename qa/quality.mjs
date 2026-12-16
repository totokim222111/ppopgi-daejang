// Test stalled GPU completion, tab restart and loss of an actual WebGL context in isolation.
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
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))})
 const wait=selector=>p.waitForSelector(selector,{state:'visible'})
 const tap=selector=>p.locator(selector).tap()
 const idle=()=>p.waitForSelector('#loading',{state:'hidden'})
 const current=()=>p.locator('#quality span').textContent()
 const save=()=>p.evaluate(()=>JSON.parse(localStorage['ppopgi-save-v1']))
 const change=async label=>{
  await tap('#quality')
  await idle()
  assert.equal(await current(),label)
 }
 const checkBar=async screen=>{
  for(const width of [320,360,375,390,430,490,510,568,640,768,1440]){
   await p.setViewportSize({width,height:width<560?810:width<700?358:900})
   const result=await p.evaluate(()=>{
    const controls=document.querySelectorAll('nav button, header>*, #playbar .round')
    return Array.from(controls).filter(c=>c.offsetWidth).map(c=>{
     const {left,right,top,bottom}=c.getBoundingClientRect()
     const inside=left>=0&&right<=innerWidth&&top>=0&&bottom<=innerHeight
     const hit=document.elementFromPoint((left+right)/2,(top+bottom)/2)
     const overlap=Array.from(controls).some(o=>{
      if(o===c||!o.offsetWidth)return false
      const r=o.getBoundingClientRect()
      return r.left<right&&r.right>left&&r.top<bottom&&r.bottom>top
     })
     return [c.id||c.className,inside&&!overlap&&(c.classList.contains('money')||c.contains(hit))]
    }).filter(entry=>!entry[1])
   })
   assert.deepEqual(result,[],screen+' overlaps at '+width+': '+JSON.stringify(result))
   if(process.argv[3]&&[390,1440].includes(width))await p.screenshot({path:process.argv[3]+'-'+screen+'-'+width+'.png'})
  }
 }
 await p.goto(process.argv[2]||'http://127.0.0.1:5193/',{waitUntil:'networkidle'})
 await checkBar('title')
 await change('저화질')
 await p.reload({waitUntil:'networkidle'})
 assert.equal(await current(),'저화질')
 await change('고화질')
 await tap('#start');await wait('[data-screen=hall] #enter');await idle()
 await checkBar('hall')
 await change('저화질')
 await change('고화질')
 console.log('Title, preference reload and hall OK')
 // Return TIMEOUT_EXPIRED only for our cabinet fence. Do not block real input.
 await p.evaluate(()=>{
  const gl=document.querySelector('#game').getContext('webgl2')
  window.polls=0
  gl.clientWaitSync=()=>{polls++;return gl.TIMEOUT_EXPIRED}
 })
 await tap('#enter');await wait('[data-screen=machine] #drop')
 assert.equal(await current(),'저화질')
 assert.ok(await p.evaluate(()=>polls>1&&!localStorage['ppopgi-hd-start']))
 await p.evaluate(()=>{delete document.querySelector('#game').getContext('webgl2').clientWaitSync})
 await checkBar('low')
 const initial=await save()
 await change('고화질')
 await checkBar('high')
 assert.deepEqual(await save(),initial)
 console.log('Timed out, switched to low and back without changing the board')
 const reload=p.waitForEvent('load')
 await p.evaluate(()=>{document.querySelector('#game').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()})
 await reload
 await wait('[data-screen=machine] #drop')
 assert.equal(await current(),'저화질')
 assert.deepEqual(await save(),initial)
 console.log('Context loss recovered the same cabinet')
 // A killed browser leaves a start marker and runs no pagehide cleanup.
 await p.evaluate(()=>{localStorage['ppopgi-quality']='high';localStorage['ppopgi-hd-start']='1'})
 await p.reload({waitUntil:'networkidle'})
 assert.equal(await current(),'저화질')
 assert.ok(await p.evaluate(()=>!localStorage['ppopgi-hd-start']))
 await change('고화질')
 await p.reload({waitUntil:'networkidle'})
 assert.equal(await current(),'고화질')
 assert.deepEqual(errors,[])
 console.log('Interrupted startup and manual override OK')
}finally{await browser.close()}
