// Quick looks for iteration. Runs headless Chrome through the Windows isolation launcher.
// node qa/peek.mjs <outDir> <id> aim                 one frame of the cabinet before a play
// node qa/peek.mjs <outDir> <id> strip [gap] [n] [mode] [from]   a frame every `gap` s through a play (film strip)
// node qa/peek.mjs <outDir> <id> stick [gap] [n]     frames while the stick is held right for 0.8 s and released
// env MOBILE=1 for 390×844, ZOOM=1/ANGLE=1 to press those buttons first, URL to point at another server.
import {spawn} from 'node:child_process'
import {mkdtemp,rm,mkdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('Isolated input session unavailable')
const {chromium}=await import('playwright-core')
const [,,dir='qa/peek',idArg='1',what='aim',gapArg='.1',nArg='40',modeArg='0',fromArg='0']=process.argv
const out=path.resolve(dir),id=+idArg,gap=+gapArg,n=+nArg,mobile=!!process.env.MOBILE
await mkdir(out,{recursive:true})
const profile=await mkdtemp(path.join(tmpdir(),'ppopgi-peek-')),errors=[]
let c
try{
 c=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist'],
  viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1})
 const p=c.pages()[0]||await c.newPage()
 p.setDefaultTimeout(65000)
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))})
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(process.env.URL||'http://127.0.0.1:5193/',{waitUntil:'networkidle'})
 await p.evaluate(()=>{Date.now=()=>37})
 const step=t=>p.evaluate(t=>window.__qaHook.step(t),t)
 const shot=async name=>{await p.evaluate(()=>window.__qaHook.render());await p.screenshot({path:path.join(out,name+'.png')})}
 await p.evaluate(id=>window.__qaHook.open(id,37),id);await step(.3)
 if(id>=0){
  if(process.env.ZOOM)await p.evaluate(()=>document.querySelector('#zoom').click())
  if(process.env.ANGLE)for(let i=0;i<+process.env.ANGLE;i++)await p.evaluate(()=>document.querySelector('#angle').click())
  await step(1)
 }
 const tag='c'+id+'-'
 if(what==='aim')await shot(tag+'aim')
 else if(what==='stick'){
  await p.keyboard.down('ArrowRight')
  for(let i=0;i<n;i++){if(Math.abs(i*gap-(+process.env.HOLD||.8))<gap/2)await p.keyboard.up('ArrowRight');await step(gap);await shot(tag+'stick-'+String(i).padStart(3,'0'))}
 }else{
  await p.evaluate(m=>{document.querySelectorAll('#modes button')[m]?.click()},+modeArg)
  // NUDGE=Right:.3,Down:.2 steers with the stick first, as a player does: nobody drops from dead centre over a prize.
  for(const part of (process.env.NUDGE||'').split(',').filter(Boolean)){const [k,t]=part.split(':');await p.keyboard.down('Arrow'+k);await step(+t);await p.keyboard.up('Arrow'+k)}
  if(process.env.NUDGE)await step(1.2)
  await p.evaluate(()=>document.querySelector('#drop').click())
  if(+fromArg)await step(+fromArg)
  for(let i=0;i<n;i++){await step(gap);await shot(tag+'strip-'+String(i).padStart(3,'0'))}
 }
}finally{if(c)await c.close();await rm(profile,{recursive:true,force:true})}
console.log('peek',what,'errors',errors)
