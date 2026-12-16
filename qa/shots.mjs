// Fixed-seed scene captures for before/after sheets. Usage: node qa/shots.mjs <outDir> [url]
// Runs headless Chrome through the Windows isolation launcher so the desktop is never touched.
import {spawn} from 'node:child_process'
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('Isolated input session unavailable')
const {chromium}=await import('playwright-core')
const out=path.resolve(process.argv[2]||'qa/shots')
const target=process.argv[3]||'http://127.0.0.1:5193/'
await mkdir(out,{recursive:true})
const log={},errors=[]
for(const mobile of [false,true]){
 const profile=await mkdtemp(path.join(tmpdir(),'ppopgi-shots-'))
 let c
 try{
  c=await chromium.launchPersistentContext(profile,{
   channel:'chrome',headless:true,
   args:['--enable-gpu','--ignore-gpu-blocklist'],
   viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1
  })
  const p=c.pages()[0]||await c.newPage()
  p.setDefaultTimeout(65000)
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,280))})
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(target,{waitUntil:'networkidle'})
  await p.evaluate(()=>{Date.now=()=>37})
  const tag=mobile?'m-':''
  const step=t=>p.evaluate(t=>window.__qaHook.step(t),t)
  const state=()=>p.evaluate(()=>{const s=window.__qaHook.stats,b=window.__qaHook.b;return {phase:s.phase,c:s.c&&{...s.c},pos:s.pos,held:b?.held?.k||null,miss:b?.miss||'',wins:b?.wins?.length||0,detail:s.detail}})
  const shot=async name=>{
   await p.evaluate(()=>window.__qaHook.render())
   await p.screenshot({path:path.join(out,tag+name+'.png')})
   log[tag+name]=await state()
  }
  const open=async id=>{await p.evaluate(id=>window.__qaHook.open(id,37),id);await step(.3)}
  // Hall: idle, mid-stride on the way to the nearest cabinet, then standing at its controls.
  await open(-1);await shot('hall')
  if(!mobile){
   await p.keyboard.down('ArrowLeft');await step(.3);await p.keyboard.up('ArrowLeft')
   await p.keyboard.down('ArrowUp');await step(.6);await shot('hall-walk')
   await step(.76);await p.keyboard.up('ArrowUp');await step(.9);await shot('hall-stand')
  }
  // One full round per featured cabinet, captured at fixed offsets into each phase.
  for(const id of mobile?[1]:[1,0,4]){
   await open(id);await shot('c'+id+'-aim')
   if(id===1&&!mobile){
    await p.evaluate(()=>document.querySelector('#angle').click());await step(.2);await shot('c1-top')
    await p.evaluate(()=>document.querySelector('#angle').click());await step(.2)
   }
   await p.evaluate(()=>document.querySelector('#drop').click())
   await step(.4)
   await p.evaluate(()=>document.querySelector('#drop').click())
   const want={lower:.5,close:.6,lift:.55,carry:.6},seen={}
   let last='',since=0
   for(let t=0;t<14;t+=.05){
    await step(.05)
    const ph=await p.evaluate(()=>window.__qaHook.stats.phase)
    if(ph!==last){last=ph;since=0}else since+=.05
    if(want[ph]!=null&&!seen[ph]&&since>=want[ph]-1e-6){
     seen[ph]=1;await shot('c'+id+'-'+ph)
     // The solver's contact spheres drawn over the same frame: they must sit on the drawn fingers and hub.
     if(id===1&&!mobile&&ph==='close'){
      await p.evaluate(()=>{const v=window.__qaHook.view;v.debug=true;v.probe(window.__qaHook.b.claw,window.__qaHook.b.m)})
      await shot('c1-probe')
      await p.evaluate(()=>{const v=window.__qaHook.view;v.debug=false;v.pins.visible=false})
     }
    }
    if(ph==='aim'&&t>1)break
   }
   await shot('c'+id+'-end')
   await p.evaluate(()=>{for(const s of ['#cashout','#hold','.exit']){const b=document.querySelector(s);if(b&&b.offsetWidth){b.click();break}}})
  }
 }finally{if(c)await c.close();await rm(profile,{recursive:true,force:true})}
}
await writeFile(path.join(out,'states.json'),JSON.stringify({errors,log},null,1))
console.log('shots',Object.keys(log).length,'errors',errors)
