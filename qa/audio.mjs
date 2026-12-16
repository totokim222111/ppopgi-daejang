// Watch actual Web Audio buffer starts. A successful HTTP fetch alone would miss fallback oscillators.
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('No isolated browser')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--mute-audio']})
try{
 const p=await browser.newPage()
 await p.addInitScript(()=>{
  window.sounds=[]
  const start=AudioBufferSourceNode.prototype.start,play=HTMLMediaElement.prototype.play
  AudioBufferSourceNode.prototype.start=function(...args){
   sounds.push(Math.round(1000*this.buffer.duration))
   return start.apply(this,args)
  }
  HTMLMediaElement.prototype.play=function(...args){
   window.music=this
   return play.apply(this,args)
  }
 })
 await p.goto(process.argv[2]||'http://127.0.0.1:5193/')
 await p.evaluate(()=>__qaHook.open(1,37))
 await p.waitForFunction(()=>sounds.includes(610)&&window.music?.currentTime>0)
 const result=await p.evaluate(()=>{
  const b=__qaHook.b,corners=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]]
  const opening=sounds.splice(0)
  document.querySelector('#drop').click()
  __qaHook.step(.4)
  const credit=sounds.splice(0)
  for(let i=0;i<2400;i++)b.update(1/120,...corners[Math.floor(i/150)%8])
  const travel=sounds.splice(0)
  document.querySelector('#drop').click()
  __qaHook.step(12)
  const drop=sounds.splice(0)
  document.querySelector('#sound').click()
  return {opening,credit,travel,drop,src:new URL(music.currentSrc).pathname,loop:music.loop,muted:music.paused}
 })
 console.log(result)
 assert.ok(result.travel.some(n=>n===193||n===340))
 assert.ok(result.credit.includes(720))
 assert.ok(!result.drop.includes(720)&&result.drop.includes(297)&&result.drop.includes(260))
 assert.equal(result.src,'/sound/window-yue2.mp3')
 assert.ok(result.loop&&result.muted)
}finally{await browser.close()}
