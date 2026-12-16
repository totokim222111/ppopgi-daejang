// Bake alternate draw lists against the exact GLB vertex order before Vite hashes the assets.
// No model conversion, extra vertex buffers, physics changes or decimation in the browser.
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {NodeIO} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {MeshoptSimplifier,MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer'
import {stock} from '../src/catalog.js'

const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder})
const folder='src/generated/'
function pack(name,lists){
 const lengths={},chunks=[]
 for(const [key,levels] of Object.entries(lists)){
  lengths[key]=levels.map(indices=>indices.length)
  chunks.push(...levels)
 }
 const src=Buffer.concat(chunks.map(a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength)))
 const encoded=MeshoptEncoder.encodeIndexBuffer(src,src.length/2,2)
 const decoded=Buffer.alloc(src.length)
 MeshoptDecoder.decodeIndexBuffer(decoded,src.length/2,2,encoded)
 // The triangle codec can rotate vertices, but must preserve winding.
 const a=new Uint16Array(src.buffer,src.byteOffset,src.length/2)
 const b=new Uint16Array(decoded.buffer,decoded.byteOffset,decoded.length/2)
 for(let i=0;i<a.length;i+=3){
  const at=a[i]===b[i]?0:a[i+1]===b[i]?1:2
  for(let j=0;j<3;j++)assert.equal(a[i+(at+j)%3],b[i+j])
 }
 writeFileSync(folder+name+'.bin',Buffer.concat([Buffer.from(JSON.stringify(lengths)+'\n'),encoded]))
}

// Identify tiny sewn-on patches independently of their thread color.
function patchSizes(n,indices){
 const parent=Uint32Array.from({length:n},(_,i)=>i)
 function root(i){
  while(parent[i]!==i)i=parent[i]=parent[parent[i]]
  return i
 }
 for(let i=0;i<indices.length;i+=3){
  const a=root(indices[i])
  parent[root(indices[i+1])]=a
  parent[root(indices[i+2])]=a
 }
 const sizes=new Uint32Array(n)
 for(let i=0;i<n;i++)sizes[root(i)]++
 return parent.map(i=>sizes[root(i)])
}

function reduce(p,plush){
 const pos=p.getAttribute('POSITION'),n=pos.getCount()
 const xyz=new Float32Array(n*3),lock=new Uint8Array(n)
 const normal=p.getAttribute('NORMAL'),color=p.getAttribute('COLOR_0'),uv=p.getAttribute('TEXCOORD_0')
 const weights=plush?[.16,.16,.16,.026,.026,.026,.006,.006]:[.12,.12,.12,.25,.25]
 const attrs=new Float32Array(n*weights.length)
 const value=[],point=[]
 assert.ok(n<65536)
 for(let i=0;i<n;i++){
  xyz.set(pos.getElement(i,point),3*i)
  const offset=i*weights.length
  if(plush){
   color.getElement(i,value)
   for(let j=0;j<3;j++)attrs[offset+j]=value[j]
  }
  normal.getElement(i,value)
  for(let j=0;j<3;j++)attrs[offset+weights.length-5+j]=value[j]
  if(uv){
   uv.getElement(i,value)
   for(let j=0;j<2;j++)attrs[offset+weights.length-2+j]=value[j]
  }
 }
 // Preserve the hanging loop and extremities. Embroidered lines are tiny,
 // disconnected patches. A color metric alone can erase an entire smile.
 const indices=Uint32Array.from(p.getIndices().getArray())
 let stitches=0
 if(plush){
  const sizes=patchSizes(n,indices)
  const min=pos.getMin([]),max=pos.getMax([])
  const unit=(i,d)=>(xyz[i*3+d]-min[d])/(max[d]-min[d])
  for(let i=0;i<n;i++){
   const x=unit(i,0),y=unit(i,1),z=unit(i,2)
   if(Math.min(x,y,z)<.005||x>.995||y>.93||z>.995)lock[i]=1
   const j=i*weights.length
   const dark=Math.max(attrs[j],attrs[j+1],attrs[j+2])<.10
   if(y>.26&&z>.68&&Math.abs(x-.5)<.32&&(dark||sizes[i]<=96)){
    lock[i]=1
    stitches++
   }
  }
 }
 return (triangles,proxy=false)=>{
  if(plush&&!proxy)triangles=Math.max(triangles,Math.round(2450+1.7*stitches))
  const [out]=MeshoptSimplifier.simplifyWithAttributes(indices,xyz,3,attrs,weights.length,
   proxy?weights.map((w,i)=>i<3?w*.16:w*.3):weights,proxy?null:lock,triangles*3,
   proxy?.08:plush?.033:.018,plush?['Permissive','RegularizeLight']:['RegularizeLight'])
  assert.ok(out.length&&out.length%3===0&&out.length<=indices.length)
  for(let i=0;i<out.length;i+=3){
   const a=out[i],b=out[i+1],c=out[i+2]
   assert.ok(a<n&&b<n&&c<n&&a!==b&&b!==c&&a!==c)
  }
  return Uint16Array.from(out)
 }
}

export async function drawIndices(classic){
 await Promise.all([MeshoptSimplifier.ready,MeshoptDecoder.ready,MeshoptEncoder.ready])
 mkdirSync(folder,{recursive:true})
 for(const [id,[,,,kind,pool]] of stock.entries()){
  if(kind==='box')continue
  const lists={}
  for(const key of pool){
   const doc=await io.read('public/prizes/'+key+'.glb')
   const p=doc.getRoot().listMeshes()[0].listPrimitives().find(p=>p.getMaterial().getAlphaMode()!=='BLEND')
   const level=reduce(p,true)
   lists[key]=[level(6100),level(3600),level(1250,true)]
  }
  pack('stock'+id,lists)
 }
 if(classic)return
 // Only cull detail on existing outfits, hair and footwear. Leave faces, hands,
 // skin, skeletons, animation clips, material seams and all GLBs untouched.
 const clothes={}
 for(const id of ['gemhwang','chatjip','claude']){
  const doc=await io.read('public/cast/'+id+'.glb')
  for(const [m,mesh] of doc.getRoot().listMeshes().entries()){
   for(const [i,p] of mesh.listPrimitives().entries()){
    const mat=p.getMaterial().getName(),count=p.getIndices().getCount()
    if(count<6000||!/^(hair|boot|loafer|shirt|blouse|skirt|jacket|pouch|bow |shorts|vest|halter)/i.test(mat))continue
    const indices=reduce(p,false)(Math.round(count/3*.28))
    if(indices.length<count*.9)clothes[id+'/'+m+'/'+i]=[indices]
   }
  }
 }
 pack('wardrobe',clothes)
}
