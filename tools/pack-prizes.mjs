import {NodeIO,Logger,VertexLayout} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {simplify,prune} from '@gltf-transform/functions'
import {MeshoptSimplifier} from 'meshoptimizer'
import fs from 'node:fs'
import {catalog} from '../src/catalog.js'
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).setVertexLayout(VertexLayout.SEPARATE)
await MeshoptSimplifier.ready
for(const {k,set} of Object.values(catalog)){
 const base='models/prize-'+set+'/'
 const path='game-ready/'+k+'.glb'
 const src=fs.existsSync(base+path)?base+path:base+'nine-v1/'+path
 const doc=await io.read(src)
 doc.setLogger(new Logger(Logger.Verbosity.WARN))
 const mesh=doc.getRoot().listMeshes()[0]
 // The cabinet computes live dents at each finger, instead of playing baked press poses.
 mesh.setWeights([]).setExtras({})
 for(const p of mesh.listPrimitives()){
  for(const target of p.listTargets())target.dispose()
  const col=p.getAttribute('COLOR_0')
  if(col.getArray() instanceof Float32Array){
   col.setArray(Uint8Array.from(col.getArray(),x=>Math.round(Math.min(1,x)*255))).setNormalized(true)
  }
 }
 const triangles=()=>mesh.listPrimitives().reduce((n,p)=>n+p.getIndices().getCount()/3,0)
 const original=triangles()
 await doc.transform(prune(),simplify({simplifier:MeshoptSimplifier,ratio:Math.min(.93,12500/original),error:.0045}))
 const bytes=await io.writeBinary(doc)
 fs.writeFileSync('public/prizes/'+k+'.glb',bytes)
 console.log(k,original,triangles(),bytes.length)
}
