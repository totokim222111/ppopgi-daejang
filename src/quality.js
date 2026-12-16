// Chrome may advertise a Linux desktop on an Android tablet with a keyboard.
export const android=typeof navigator!=='undefined'&&(
 /Android/i.test(navigator.userAgent)||navigator.userAgentData?.platform==='Android'||
 (navigator.maxTouchPoints>0&&/Linux/i.test(navigator.platform)))

const setting='ppopgi-quality',pending='ppopgi-hd-start'
export let compact=false,recovered=false
export function setQuality(low){
 compact=low
 try{localStorage.setItem(setting,low?'low':'high')}catch{}
}
function clearPending(){
 try{localStorage.removeItem(pending)}catch{}
}
try{
 compact=localStorage.getItem(setting)==='low'
 // A killed renderer cannot run a timeout or its cleanup. Do not repeat the
 // same expensive first draw on the next launch.
 if(localStorage.getItem(pending)){
  recovered=true
  setQuality(true)
  clearPending()
 }
}catch{}

const frame=()=>new Promise(requestAnimationFrame)
// Time visible work only. Do not count asset downloads, background tabs or a
// normal navigation as a GPU stall. A fence checks actual completion without
// a blocking readPixels/finish call on the UI thread.
export async function checkHighQuality(gl,load,prepare,draw){
 const limit=4000
 let start=performance.now()
 function arm(){
  start=performance.now()
  if(document.hidden)return clearPending()
  try{localStorage.setItem(pending,'1')}catch{}
 }
 function check(){
  if(gl.isContextLost())throw Error('WebGL context lost')
  if(!document.hidden&&performance.now()-start>limit)throw Error('High quality frame stalled')
 }
 window.addEventListener('pagehide',clearPending)
 document.addEventListener('visibilitychange',arm)
 arm()
 try{
  // Set the recovery marker before parsing the models. Network latency
  // itself must never be a reason to change the user's preference.
  await load()
  start=performance.now()
  // Let parallel shader compilation progress while the loading UI animates.
  // A responsive loading screen is not itself evidence of a freeze.
  let ready=false,failure
  const deadline=12000
  let elapsed=0
  prepare().then(()=>{ready=true},e=>{failure=e;ready=true})
  do{
   await frame()
   check()
   if(!document.hidden)elapsed+=performance.now()-start
   if(elapsed>deadline)throw Error('Shader preparation timed out')
   start=performance.now()
  }while(!ready)
  if(failure)throw failure
  for(let i=0;i<2;i++){
   start=performance.now()
   draw()
   const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
   if(!fence)throw Error('Unable to sync WebGL')
   try{
    gl.flush()
    let status
    do{
     await frame()
     check()
     status=gl.clientWaitSync(fence,0,0)
    }while(status===gl.TIMEOUT_EXPIRED)
    if(status===gl.WAIT_FAILED)throw Error('WebGL fence failed')
   }finally{gl.deleteSync(fence)}
  }
 }finally{
  clearPending()
  window.removeEventListener('pagehide',clearPending)
  document.removeEventListener('visibilitychange',arm)
 }
}
