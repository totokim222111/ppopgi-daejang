// Build a second LOD from the released meshes. Keep vertex colors (including veil
// opacity) in the collapse metric so small embroidered features survive.
import {NodeIO,Logger,VertexLayout} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {prune} from '@gltf-transform/functions'
import {MeshoptSimplifier as opt} from 'meshoptimizer'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {catalog} from '../src/catalog.js'

const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).setVertexLayout(VertexLayout.SEPARATE)
// Protect the silhouette used by the original collision proxy, including
// the thin loop at the crown, even if it has very little surface area.
function silhouette(pos){
 const points=pos.getArray(),lock=new Uint8Array(pos.getCount())
 const min=pos.getMin([]),max=pos.getMax([])
 for(let i=0;i<lock.length;i++)for(let a=0;a<3;a++){
  const v=(points[3*i+a]-min[a])/(max[a]-min[a])
  if(v<.02||v>(a===1?.92:.97))lock[i]=1
 }
 for(const x of [-1,0,1])for(const y of [-1,0,1])for(const z of [-1,0,1]){
  let best=-Infinity,at=0
  for(let i=0;i<lock.length;i++){
   const dot=x*points[3*i]+y*points[3*i+1]+z*points[3*i+2]
   if(dot>best){best=dot;at=i}
  }
  lock[at]=1
 }
 return lock
}
await opt.ready
mkdirSync('public/compact',{recursive:true})
for(const key of Object.keys(catalog)){
 const doc=await io.read('public/prizes/'+key+'.glb')
 doc.setLogger(new Logger(Logger.Verbosity.WARN))
 const root=doc.getRoot()
 for(const mat of root.listMaterials())mat.setNormalTexture(null)
 for(const ext of root.listExtensionsUsed())if(ext.extensionName==='KHR_materials_sheen')ext.dispose()
 const bounds=[]
 assert.equal(root.listMeshes().length,1)
 for(const p of root.listMeshes()[0].listPrimitives()){
  p.setAttribute('TEXCOORD_0',null)
  const index=p.getIndices(),pos=p.getAttribute('POSITION'),color=p.getAttribute('COLOR_0')
  bounds.push(pos.getMax([]).map((n,i)=>n-pos.getMin([])[i]))
  const target=p.getMaterial().getAlphaMode()==='BLEND'?600:3600
  if(index.getCount()<=target*3)continue
  const attributes=Float32Array.from(color.getArray(),c=>c/255)
  const weights=Array(color.getElementSize()).fill(.13)
  const [indices]=opt.simplifyWithAttributes(Uint32Array.from(index.getArray()),pos.getArray(),3,
   attributes,weights.length,weights,silhouette(pos),target*3,.04,['Permissive'])
  const [remap,count]=opt.compactMesh(indices)
  index.setArray(Uint16Array.from(indices))
  for(const a of p.listAttributes()){
   const src=a.getArray(),n=a.getElementSize(),out=new src.constructor(n*count)
   for(let i=0;i<remap.length;i++)if(remap[i]<count)out.set(src.subarray(i*n,i*n+n),n*remap[i])
   a.setArray(out)
  }
 }
 await doc.transform(prune())
 const path='public/compact/'+key+'.glb'
 await io.write(path,doc)
 const result=(await io.read(path)).getRoot()
 assert.equal(result.listTextures().length,0)
 let triangles=0
 for(const [j,p] of result.listMeshes()[0].listPrimitives().entries()){
  const size=a=>a.getMax([]).map((n,i)=>n-a.getMin([])[i])
  const extents=size(p.getAttribute('POSITION'))
  const original=bounds[j]
  assert.ok(extents.every((v,i)=>Math.abs(v-original[i])<=.01*Math.max(...original)),key+' silhouette')
  const count=p.getAttribute('POSITION').getCount(),indices=p.getIndices().getArray()
  for(const semantic of ['POSITION','NORMAL','COLOR_0']){
   const a=p.getAttribute(semantic)
   assert.equal(a.getCount(),count)
   assert.ok(a.getArray().every(Number.isFinite))
  }
  assert.ok(indices.length&&indices.every(i=>i<count))
  triangles+=indices.length/3
 }
 console.log(key,triangles)
}
