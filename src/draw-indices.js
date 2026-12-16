import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'

// One optional, compressed index stream per cabinet. A missing cache asset must
// never prevent entry. The GLB alone always contains the full detail mesh.
export async function readIndices(url){
 try{
  const [response]=await Promise.all([fetch(url,{signal:AbortSignal.timeout(8000)}),MeshoptDecoder.ready])
  if(!response.ok)throw Error('HTTP '+response.status)
  const bytes=new Uint8Array(await response.arrayBuffer()),end=bytes.indexOf(10)
  if(end<1||end>8192)throw Error('Invalid index header')
  const lengths=JSON.parse(new TextDecoder().decode(bytes.subarray(0,end)))
  const count=Object.values(lengths).flat().reduce((a,b)=>a+b,0)
  if(!Number.isInteger(count)||count<=0||count>1500000)throw Error('Invalid index count')
  const indices=new Uint16Array(count)
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),count,2,bytes.subarray(end+1))
  let offset=0
  const lists={}
  for(const [key,sizes] of Object.entries(lengths)){
   lists[key]=sizes.map(n=>{
    const start=offset
    offset+=n
    return indices.subarray(start,offset)
   })
  }
  return lists
 }catch(error){
  console.warn('Using original mesh indices',error)
  return {}
 }
}
