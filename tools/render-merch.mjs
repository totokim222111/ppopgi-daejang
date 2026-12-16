import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import sharp from 'sharp'
if(process.platform==='win32'&&!spawn[Symbol.for('codex.isolatedChromium')])throw Error('No isolated browser')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--ignore-gpu-blocklist']})
try{
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e.message))
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,160))})
 await page.goto(process.argv[2]||'http://127.0.0.1:5184/')
 await page.exposeFunction('saveMeshRender',async(k,b)=>{
  const data=Buffer.from(b,'base64')
  if(k==='cover')await writeFile('public/cover.webp',data)
  else await sharp(data).resize(240).webp({quality:93}).toFile('public/'+k+'.webp')
 })
 await page.evaluate(async()=>{const {renderMerch}=await import('/tools/render-merch.js');await renderMerch(window.saveMeshRender)})
}finally{await browser.close()}
