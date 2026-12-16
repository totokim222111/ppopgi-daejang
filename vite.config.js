import {cpSync} from 'node:fs'
import {resolve} from 'node:path'
import {defineConfig} from 'vite'
import {drawIndices} from './tools/draw-indices.mjs'

// Both builds share gameplay. Swap the cast at build time and keep its GLBs out of Classic.
export default defineConfig(async ({mode})=>{
 await drawIndices(mode==='classic')
 if(mode!=='classic')return {}
 return {
  resolve:{alias:[{find:/^\.\/cast\.js$/,replacement:resolve('src/classic.js')}]},
  build:{outDir:'dist-classic',copyPublicDir:false},
  plugins:[{
   name:'classic-edition',
   transformIndexHtml(html){
    return html.replace('젬짱과 함께 ','').replace('뽑기대장 · 3D','뽑기대장 클래식 · 3D')
   },
   writeBundle({dir}){
    cpSync('public',dir,{recursive:true,filter:src=>resolve(src)!==resolve('public/cast')})
   }
  }]
 }
})
