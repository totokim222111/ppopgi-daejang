// Evaluate an expression in a cabinet view. node qa/eval.mjs <id> "<js returning JSON-able>"  (isolated headless Chrome)
import {spawn} from 'node:child_process'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('Isolated input session unavailable')
const {chromium}=await import('playwright-core')
const profile=await mkdtemp(path.join(tmpdir(),'ppopgi-eval-')),errors=[]
let c
try{
 c=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist'],viewport:{width:1440,height:900},deviceScaleFactor:1})
 const p=c.pages()[0]||await c.newPage()
 p.setDefaultTimeout(65000)
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))})
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto(process.env.URL||'http://127.0.0.1:5193/',{waitUntil:'networkidle'})
 await p.evaluate(id=>window.__qaHook.open(id,37),+process.argv[2])
 await p.evaluate(()=>{window.__qaHook.step(1.3);window.__qaHook.render()})
 console.log(JSON.stringify(await p.evaluate(process.argv[3])),'errors',errors)
}finally{if(c)await c.close();await rm(profile,{recursive:true,force:true})}
