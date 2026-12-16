import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import assert from 'node:assert/strict'
const classic=process.argv.includes('--classic')
const root=classic?'dist-classic':'dist'
const models=classic?66:69
const entries=fs.readdirSync(root,{recursive:true})
const files=entries.filter(f=>fs.statSync(path.join(root,f)).isFile())
const records=JSON.parse(fs.readFileSync('models/game-manifest.json','utf8'))
let total=0
for(const f of files){
 const payload=fs.readFileSync(path.join(root,f))
 total+=payload.length
 assert.ok(payload.length<24000000,f)
 assert.ok(f==='_headers'||/\.(js|css|txt|wav|mp3|woff2|webp|glb|html)$/.test(f)||/^(stock[01345]|wardrobe)-[\w-]+\.bin$/.test(path.basename(f)),f)
 const bytes=payload.toString('latin1')
 for(const forbidden of [/__qaHook/,/([DEF]:[\\/](Dev_E|CodexData|testgame))/,/C:[\\/]Users/,/127\.0\.0\.1:8188/,/cloudflare_dpapi/i,/Bearer [A-Za-z0-9_\-.]{12,}/,/sk-[A-Za-z0-9_\-]{25,}/,/tripo_assets|prompt_id|idempotency_key/,/PRIVATE KEY-----/]){
   assert.ok(!forbidden.test(bytes),f+' unexpected marker '+forbidden)
 }
 if(classic&&/\.(js|html)$/.test(f))assert.doesNotMatch(payload.toString(),/젬짱|지피짱|클로드짱|gemhwang|chatjip|claude|\/cast\//i)
 if(f.endsWith('.glb')){
  const rec=records[f.split(path.sep).join('/')]
  assert.ok(rec,'Unexpected GLB '+f)
  assert.equal(payload.length,rec.bytes)
  assert.equal(crypto.createHash('sha256').update(payload).digest('hex'),rec.sha256)
 }
}
assert.equal(files.filter(f=>f.endsWith('.glb')).length,models)
assert.equal(Object.keys(records).length,69)
assert.equal(files.filter(f=>f.endsWith('.bin')).length,classic?5:6)
assert.equal(files.some(f=>path.basename(f).startsWith('wardrobe-')),!classic)
const entriesByPath=new Set(files.map(f=>f.split(path.sep).join('/')))
for(const k of Object.keys(records)){
 if(classic&&k.startsWith('cast/')){assert.ok(!entriesByPath.has(k));continue}
 assert.ok(entriesByPath.has(k),k)
 if(k.startsWith('prizes/')){
  assert.ok(entriesByPath.has(k.replace('.glb','.webp')),k)
  const small=k.replace('prizes/','compact/')
  assert.ok(entriesByPath.has(small)&&records[small].bytes<records[k].bytes,small)
 }
}
console.log(root,files.length,'files',total,'bytes,',models,'matching GLBs')
