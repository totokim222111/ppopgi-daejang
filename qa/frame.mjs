// Frame cost of a cabinet close-up with and without the back-wall mirror pass. node qa/frame.mjs [id]  (env MOBILE=1, URL)
// Headless Chrome through the Windows isolation launcher; each frame is forced to finish with a 1 px readPixels.
import {spawn} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('Isolated input session unavailable')
const {chromium}=await import('playwright-core')
const id=+(process.argv[2]||1),mobile=!!process.env.MOBILE
const profile=await mkdtemp(path.join(tmpdir(),'ppopgi-frame-')),errors=[]
let c
try{
 c=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist'],
  viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1})
 const p=c.pages()[0]||await c.newPage()
 p.setDefaultTimeout(65000)
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))})
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(process.env.URL||'http://127.0.0.1:5193/',{waitUntil:'networkidle'})
 await p.evaluate(id=>window.__qaHook.open(id,37),id)
 await p.evaluate(()=>window.__qaHook.step(1.3))
 const run=off=>p.evaluate(off=>{
  const h=window.__qaHook,v=h.view,gl=document.querySelector('canvas').getContext('webgl2'),px=new Uint8Array(4)
  const keep=v.reflect
  if(off)v.reflect=()=>{}
  const frame=()=>{h.step(1/60);h.render();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}
  for(let i=0;i<20;i++)frame()
  const t=[];for(let i=0;i<120;i++){const a=performance.now();frame();t.push(performance.now()-a)}
  v.reflect=keep
  t.sort((a,b)=>a-b)
  return {median:+t[60].toFixed(2),p90:+t[108].toFixed(2),mean:+(t.reduce((a,b)=>a+b,0)/t.length).toFixed(2),gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)}
 },off)
 const a=await run(false),b=await run(true),a2=await run(false)
 console.log('machine',id,mobile?'390x844':'1440x900','| with mirror: mean',a.mean,'median',a.median,'p90',a.p90,'ms | without: mean',b.mean,'median',b.median,'p90',b.p90,'ms | with, again: mean',a2.mean,'ms |',a.gpu,'| errors',errors.length)
}finally{if(c)await c.close();await rm(profile,{recursive:true,force:true})}
