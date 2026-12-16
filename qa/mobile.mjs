// A forced GPU readback makes the before/after test sensitive to work in each frame.
// This is a touch viewport on a desktop GPU, not a mobile-device frame rate.
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('No isolated browser')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true})
 await p.goto(process.argv[2]||'http://127.0.0.1:5193/',{waitUntil:'networkidle'})
 for(const id of [-1,0,1]){
  const result=await p.evaluate(async id=>{
   const h=window.__qaHook
   await h.open(id,37);h.step(1.1)
   const gl=document.querySelector('#game').getContext('webgl2'),px=new Uint8Array(4)
   const t=[],tris=[],calls=[]
   const draw=gl.drawElements
   let n=0,draws=0
   gl.drawElements=function(...args){n+=args[1]/3;draws++;return draw.apply(this,args)}
   for(let i=-10;i<48;i++){
    n=draws=0
    const start=performance.now()
    h.step(1/60)
    gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)
    if(i>=0){t.push(performance.now()-start);tris.push(n);calls.push(draws)}
   }
   gl.drawElements=draw
   t.sort((a,b)=>a-b)
   const avg=a=>Math.round(a.reduce((b,c)=>b+c,0)/a.length)
   return {id,size:[gl.drawingBufferWidth,gl.drawingBufferHeight],median:t[24].toFixed(2),p90:t[43].toFixed(2),indexedTriangles:avg(tris),indexedDraws:avg(calls)}
  },id)
  console.log(JSON.stringify(result))
 }
}finally{await browser.close()}
