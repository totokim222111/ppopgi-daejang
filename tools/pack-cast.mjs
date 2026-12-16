// Reuse the clothed character-sheet meshes and their own retargeted animation clips.
import {NodeIO,Logger} from '@gltf-transform/core'
import {ALL_EXTENSIONS} from '@gltf-transform/extensions'
import {copyToDocument,prune,dedup,textureCompress,resample,unpartition,meshopt} from '@gltf-transform/functions'
import {MeshoptEncoder} from 'meshoptimizer'
import sharp from 'sharp'
const sheets=process.env.CAST_SHEETS||'../ai-character-sheets/3d-models'
const fable=process.env.FABLE_DIST||'../ai_sheet_3d_fable/dist'
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder})
await MeshoptEncoder.ready
for (const [id,file,moves] of [
 ['gemhwang',sheets+'/gemhwang/original/gemhwang-pbr.glb',sheets+'/gemhwang/original/gemhwang-motions.glb'],
 ['chatjip',sheets+'/chatjip/original/chatjip-jacket.glb',fable+'/chatjip/chatjip_motions.glb'],
 ['claude',fable+'/claude_v3/claude_v3_game.glb']
]){
 const doc=await io.read(file),root=doc.getRoot()
 doc.setLogger(new Logger(Logger.Verbosity.WARN))
 const byName=new Map(root.listNodes().map(n=>[n.getName(),n]))
 const keep=/^(Idle_Loop|Walk_Loop|Jog_Fwd_Loop|Idle_Talking_Loop|idle|walk|nod|interact)$/i
 if(moves){
  const source=await io.read(moves)
  const clips=source.getRoot().listAnimations().filter(c=>keep.test(c.getName()))
  copyToDocument(doc,source,clips)
  for(const c of root.listAnimations())for(const ch of c.listChannels()){
   const target=byName.get(ch.getTargetNode()?.getName())
   if(!target)throw Error(id+' missing bone '+ch.getTargetNode()?.getName())
   ch.setTargetNode(target)
  }
 }
 for(const c of root.listAnimations()){
  const discard=!keep.test(c.getName())
  for(const ch of c.listChannels())if(discard||ch.getTargetPath()==='weights')ch.dispose()
  const active=new Set(c.listChannels().map(ch=>ch.getSampler()))
  for(const sampler of c.listSamplers())if(!active.has(sampler))sampler.dispose()
  if(discard)c.dispose()
 }
 for(const node of root.listNodes()){
  if(node.getMesh()?.getName()==='Folio')node.setMesh(null)
  node.setWeights([])
 }
 for(const mesh of root.listMeshes()){
  mesh.setExtras({}).setWeights([])
  for(const p of mesh.listPrimitives())for(const t of p.listTargets())t.dispose()
 }
 await doc.transform(prune(),dedup(),unpartition(),resample(),textureCompress({encoder:sharp,resize:[640,640],targetFormat:'webp',quality:84}),meshopt({encoder:MeshoptEncoder,level:'medium'}))
 await io.write('public/cast/'+id+'.glb',doc)
 console.log(id,root.listAnimations().map(c=>c.getName()))
}
