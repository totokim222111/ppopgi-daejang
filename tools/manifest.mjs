import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {catalog} from '../src/catalog.js'

const names=Object.keys(catalog).flatMap(k=>['prizes/'+k+'.glb','compact/'+k+'.glb'])
names.push(...['gemhwang','chatjip','claude'].map(k=>'cast/'+k+'.glb'))
const records={}
for(const name of names.sort()){
 const data=readFileSync('public/'+name)
 records[name]={bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')}
}
writeFileSync('models/game-manifest.json',JSON.stringify(records,null,2)+'\n')
