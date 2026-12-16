let ac,master,motor,amp,recorded,glassIndex=0
const samples=new Map()
const cues={countdown:.17,lower:.25,lift:.25}
// null = hall music. 'quiet' keeps the music paused between reel phases.
let phase=null,active=null,enabled=false,started=0
const music=new Audio('/sound/window-yue2.mp3');music.loop=true;music.volume=.16;music.preload='none'
export let on=true
try {on=localStorage.ppopgiMute!=='1'}catch{}
export function toggle(){on=!on;try {localStorage.ppopgiMute=on?'0':'1'}catch{};audio()}
export function audio(play=true){
 enabled=play
 try{
  if(!ac&&on){
   ac=new AudioContext();master=ac.createGain();master.connect(ac.destination)
   // iOS can ignore element.volume. Set the music level on its own Web Audio bus.
   if(ac.createMediaElementSource){
    const level=ac.createGain()
    level.gain.value=.16
    ac.createMediaElementSource(music).connect(level).connect(ac.destination)
    music.volume=1
   }
   motor=ac.createOscillator();amp=ac.createGain();amp.gain.value=0
   motor.type='triangle';motor.connect(amp).connect(master);motor.start()
   for(const name of ['glass1','glass2','glass3','servo','clack','release','coin',...Object.keys(cues)])loadSample(name)
  }
  if(ac){master.gain.value=on&&play?.36:0;if(play&&on)ac.resume().catch(()=>{})}
  syncSound()
 }catch{}
}
export function cabinetSound(next){
 if(next===phase)return
 phase=next
 started=performance.now()
 syncSound()
}
function syncSound(){
 const audible=enabled&&on
 if(!audible||phase!==null)music.pause()
 else if(music.paused)music.play().catch(()=>{})
 const buffer=audible&&samples.get(phase)
 if(active&&active.src.buffer!==buffer){
  const t=ac.currentTime
  active.vol.gain.cancelScheduledValues(t)
  active.vol.gain.setTargetAtTime(0,t,.007)
  active.src.stop(t+.04)
  active=null
 }
 if(!buffer||active)return
 const src=ac.createBufferSource(),vol=ac.createGain()
 src.buffer=buffer;src.loop=true
 vol.gain.value=0
 vol.gain.setTargetAtTime(cues[phase],ac.currentTime,.009)
 src.connect(vol).connect(master)
 src.start(0,((performance.now()-started)/1000)%buffer.duration)
 active={src,vol}
}
export function servo(power,hz=106){
 if(!amp)return
 // The recorded sweeps already contain the reel motor.
 if(active&&phase!=='countdown')power=0
 else if(phase==='countdown')power*=.62
 amp.gain.setTargetAtTime(power*(recorded?.34:.12),ac.currentTime,.055)
 if(recorded)recorded.playbackRate.setTargetAtTime(hz/141,ac.currentTime,.06)
 else motor.frequency.setTargetAtTime(hz,ac.currentTime,.052)
}
export function tone(f=750,d=.11,n=f*.9,v=.3,delay=0,type='sine'){
 if(!on||!ac)return
 let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+delay
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(n,t+d)
 g.gain.setValueAtTime(.0002,t);g.gain.linearRampToValueAtTime(v*.68,t+.013);g.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(g).connect(master);o.start(t);o.stop(t+d+.02)
}
export function jingle(win=true){
 const notes=win?[392,494,587,740]:[349,294]
 notes.forEach((n,i)=>tone(n,.38,n,.22,i*.105,'sine'))
}
async function loadSample(name){
 try{
  const response=await fetch('/sound/'+name+'.wav')
  if(!response.ok)return
  const buffer=await ac.decodeAudioData(await response.arrayBuffer())
  samples.set(name,buffer)
  if(name===phase)syncSound()
  if(name==='servo'){
   recorded=ac.createBufferSource();recorded.buffer=buffer;recorded.loop=true
   recorded.connect(amp);recorded.start()
   motor.stop();motor.disconnect()
  }
 }catch{/* Keep procedural feedback available if decoding fails. */}
}
function playSample(name,gain,rate=1,x=0){
 if(!on||!ac||!samples.has(name))return false
 const src=ac.createBufferSource(),vol=ac.createGain()
 src.buffer=samples.get(name);src.playbackRate.value=rate;vol.gain.value=gain
 src.connect(vol)
 if(ac.createStereoPanner&&x){
  const pan=ac.createStereoPanner()
  pan.pan.value=Math.max(-.88,Math.min(.88,x))
  vol.connect(pan).connect(master)
 }else vol.connect(master)
 src.start();return true
}
export function glass(impact,x){
 const strength=Math.min(1,impact/3.5)
 const sample='glass'+(1+glassIndex++%3)
 if(!playSample(sample,.26+strength*.98,1.09+strength*.16,x))tone(1900,.045,620,.14,0,'triangle')
 else playSample('clack',.06+strength*.19,1.56,x)
}
export function clack(open=false){
 if(!playSample(open?'release':'clack',open?.55:.79,open?1.32:1.14))tone(239,.136,64,.55,0,'triangle')
}
export function coin(){
 cabinetSound('countdown')
 if(!playSample('coin',.88,1.14))tone(1240,.18,2100)
}
