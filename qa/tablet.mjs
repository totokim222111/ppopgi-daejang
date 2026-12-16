// A forced GPU readback makes the before/after test sensitive to work in each frame.
// This is a touch viewport on a desktop GPU, not a mobile-device frame rate.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('No isolated browser')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2,hasTouch:true,isMobile:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36'})
 const errors=[],models=[],memory=new Map()
 p.setDefaultTimeout(60000)
 p.on('request',r=>{
  const path=new URL(r.url()).pathname
  if(path.endsWith('.glb')&&!path.startsWith('/cast/'))models.push(path)
 })
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('crash',()=>errors.push('crash'))
 await p.addInitScript(()=>localStorage.setItem('ppopgi-quality','low'))
 await p.goto('http://127.0.0.1:5193/',{waitUntil:'networkidle'})
 await p.evaluate(()=>{window.loss=0;document.querySelector('#game').addEventListener('webglcontextlost',()=>loss++);window.longest=0;new PerformanceObserver(l=>{for(const e of l.getEntries())longest=Math.max(longest,e.duration)}).observe({type:'longtask'})})
 for (const id of [-1,0,1,2,3,4,5,0,3,-1]){
  const result=await p.evaluate(async id=>{
   const h=window.__qaHook
   longest=0
   const start=performance.now()
   await h.open(id,37)
   const gl=document.querySelector('#game').getContext('webgl2'),px=new Uint8Array(4)
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
   const enter=Math.round(performance.now()-start)
   if((h.b?.m.id??-1)!==id||!document.querySelector('#game'))throw Error('failed to enter '+id)
   h.step(.9)
   const draw=gl.drawElements,arrays=gl.drawArrays
   let tris=0,calls=0
   gl.drawElements=function(...args){tris+=args[1]/3;calls++;return draw.apply(this,args)}
   gl.drawArrays=function(...args){tris+=args[2]/3;calls++;return arrays.apply(this,args)}
   for(let i=0;i<8;i++){
    h.step(1/60)
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
   }
   gl.drawElements=draw;gl.drawArrays=arrays
   await new Promise(r=>setTimeout(r,90))
   if(gl.isContextLost()||loss||gl.getError())throw Error('WebGL error')
   return {id,enter,longest,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],toys:h.b?.toys.length,tris:Math.round(tris/8),calls:calls/8,heap:Math.round(performance.memory.usedJSHeapSize/1e6),mem:h.stats.detail?.mem}
  },id)
  console.log(JSON.stringify(result))
  if(id>=0){
   assert.ok(result.tris<250000)
   assert.ok(result.buffer[0]*result.buffer[1]<=600000)
   if(memory.has(id)){
    const first=memory.get(id)
    assert.ok(result.mem.textures<=first.textures+2&&result.mem.geometries<=first.geometries+8)
   }
   memory.set(id,result.mem)
  }
  if(id===0&&process.argv[2])await p.screenshot({path:process.argv[2]})
 }
 assert.ok(models.length&&models.every(path=>path.startsWith('/compact/')))
 if(errors.length)throw Error(errors.join(','))
}finally{await browser.close()}
