// Test the built client with the production content security policy, without a public deployment.
import {preview} from 'vite'
import {readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const csp=readFileSync('dist/_headers','utf8').match(/Content-Security-Policy: (.+)/)[1]
const server=await preview({preview:{host:'127.0.0.1',port:5198,strictPort:true,headers:{'Content-Security-Policy':csp}}})
try{
 const child=spawn(process.execPath,['qa/browser.mjs',server.resolvedUrls.local[0]],{stdio:'inherit',windowsHide:true})
 const [code]=await once(child,'close')
 process.exitCode=code??1
}finally{await server.close()}
