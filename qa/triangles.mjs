// Count all submissions including mirrors, shadows, instancing and post-processing.
// 15 frames capture both the 3-frame mirror cycle and the 5-frame shadow cycle.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('No isolated browser')
const dir=process.argv[2]||'qa/update/triangles'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist','--mute-audio']})
try{
 for(const mobile of [true,false]){
  const platform=mobile?'tablet':'pc'
  const page=await browser.newPage({viewport:{width:1440,height:900},...mobile?{deviceScaleFactor:2,hasTouch:true,isMobile:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Tablet) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36'}:{}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
  await page.goto('http://127.0.0.1:5193/',{waitUntil:'networkidle'})
  for(const id of [-1,0,1,2,3,4,5]){
   const data=await page.evaluate(async ({id,mobile})=>{
    const h=window.__qaHook
    await h.open(id,37)
    if((h.b?.m.id??-1)!==id||document.querySelector('#quality span').textContent!=='고화질')throw Error('HD failed '+id)
    h.step(.9)
    const canvas=document.querySelector('#game'),gl=canvas.getContext('webgl2'),px=new Uint8Array(4)
    function sync(){gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}
    sync()
    const originals={},frames=[],times=[],shots={}
    let count=0
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
     const original=originals[name]=gl[name]
     gl[name]=function(...args){
      if(args[0]===gl.TRIANGLES)count+=args[name.includes('Elements')?1:2]*(name.endsWith('Instanced')?args.at(-1):1)/3
      return original.apply(this,args)
     }
    }
    for(let i=0;i<(mobile?15:6);i++){
     const t=performance.now()
     count=0;h.step(1/60);sync()
     frames.push(count);times.push(performance.now()-t)
    }
    Object.assign(gl,originals)
    function capture(label){h.render();shots[label]=canvas.toDataURL().split(',')[1]}
    capture('front')
    if(id>=0){
     h.view.zoom=1;h.view.yaw=.31;h.view.tick(0)
     for(let i=0;i<5;i++)h.render()
     capture('zoom')
    }
    if(gl.isContextLost()||gl.getError())throw Error('WebGL error')
    const main=Math.min(...frames),avg=Math.round(frames.reduce((a,b)=>a+b)/frames.length)
    return {shots,id,items:h.b?.toys.length,main,avg,peak:Math.max(...frames),times,frames,
     buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],mem:h.stats.detail.mem}
   },{id,mobile})
   for(const [name,b64] of Object.entries(data.shots))writeFileSync(dir+'/'+platform+id+'-'+name+'.png',Buffer.from(b64,'base64'))
   delete data.shots
   writeFileSync(dir+'/'+platform+id+'.json',JSON.stringify(data))
   console.log(platform,id,data.items,data.main,data.avg,data.peak,data.buffer)
   assert.ok(data.avg<(mobile?320000:420000)||id===-1)
   assert.ok(data.peak<(mobile?460000:550000)||id===-1)
  }
  // Play a known successful grab. Check the actual range used at the main draw,
  // not the last draw of a different doll that shares this geometry.
  const grab=await page.evaluate(async()=>{
   const h=window.__qaHook,seed=4691366
   await h.open(1,seed)
   const b=h.b
   const [target]=b.toys.filter(o=>Math.abs(o.x)<=b.lim.x&&Math.abs(o.z)<=b.lim.z).sort((a,b)=>b.y-a.y)
   b.aim(target.x,target.z)
   h.step(340/120)
   b.drop(0,seed)
   for(let i=0;i<140&&!(b.held&&b.phase==='lift');i++)h.step(.05)
   if(!b.held)throw Error('Expected a lift')
   const toy=h.view.items.get(b.held)
   const result={}
   toy.body.onAfterRender=(renderer,scene,camera,geometry)=>{
    if(camera===h.view.camera){
     result.drawn=geometry.drawRange.count
     result.original=toy.lib.sampler.indexAttribute.count
     result.offset=geometry.drawRange.start
    }
   }
   h.step(.1)
   result.key=toy.b.k
   result.shot=document.querySelector('#game').toDataURL().split(',')[1]
   return result
  })
  writeFileSync(dir+'/'+platform+'-lift.png',Buffer.from(grab.shot,'base64'))
  assert.ok(grab.original>0&&grab.drawn===grab.original&&grab.offset===0)
  console.log(platform,grab.key,'held',grab.drawn/3)
  await page.close()
  assert.deepEqual(errors,[])
 }
}finally{await browser.close()}
