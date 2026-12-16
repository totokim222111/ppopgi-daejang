import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import assert from 'node:assert/strict'
const entries=fs.readdirSync('dist',{recursive:true})
const files=entries.filter(f=>fs.statSync(path.join('dist',f)).isFile())
const records=JSON.parse(fs.readFileSync('models/game-manifest.json','utf8'))
let total=0
for(const f of files){
 const payload=fs.readFileSync(path.join('dist',f))
 total+=payload.length
 assert.ok(payload.length<24000000,f)
 assert.ok(f==='_headers'||/\.(js|css|txt|wav|mp3|woff2|webp|glb|html)$/.test(f),f)
 const bytes=payload.toString('latin1')
 for(const forbidden of [/__qaHook/,/([DEF]:[\\/](Dev_E|CodexData|testgame))/,/C:[\\/]Users/,/127\.0\.0\.1:8188/,/cloudflare_dpapi/i,/Bearer [A-Za-z0-9_\-.]{12,}/,/sk-[A-Za-z0-9_\-]{25,}/,/tripo_assets|prompt_id|idempotency_key/,/PRIVATE KEY-----/]){
   assert.ok(!forbidden.test(bytes),f+' unexpected marker '+forbidden)
 }
 if(f.endsWith('.glb')){
  const rec=records[f.split(path.sep).join('/')]
  assert.ok(rec,'Unexpected GLB '+f)
  assert.equal(payload.length,rec.bytes)
  assert.equal(crypto.createHash('sha256').update(payload).digest('hex'),rec.sha256)
 }
}
assert.equal(files.filter(f=>f.endsWith('.glb')).length,36)
assert.equal(Object.keys(records).length,36)
const entriesByPath=new Set(files.map(f=>f.split(path.sep).join('/')))
for(const k of Object.keys(records)){
 assert.ok(entriesByPath.has(k),k)
 if(k.startsWith('prizes/'))assert.ok(entriesByPath.has(k.replace('.glb','.webp')),k)
}
console.log('distribution',files.length,'files',total,'bytes, 36 matching GLBs')
