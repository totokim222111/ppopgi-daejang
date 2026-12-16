// Paid attempts only. The player immediately sells all prizes and uses the same pile.
import {Board,machines,step,rng} from '../src/sim.js'
import {mkdirSync,writeFileSync} from 'node:fs'
const N=Number(process.env.SEEDS||12),rounds=Number(process.env.PLAYS||35)
mkdirSync('qa/update',{recursive:true})
const rows=[]
for(const m of machines){
 const plays=[]
 for(let i=0;i<N;i++){
  const seed=123457*(27+i),b=new Board(m,seed),random=rng(seed*7)
  const results=[]
  for(let j=0;j<rounds;j++){
   const options=b.toys.filter(t=>!t.out).sort((u,v)=>(u.x*.6-u.z*.65-u.y)-(v.x*.6-v.z*.65-v.y))
   const t=options[Math.floor(random()*Math.min(5,options.length))]
   if(t)b.aim(t.x+(random()-.5)*.25,t.z+(random()-.5)*.25)
   for(let k=0;k<255;k++)b.update(step)
   b.drop(0,seed)
   for(let k=0;k<3600&&b.phase!=='aim';k++)b.update(step)
   if(b.phase!=='aim')throw Error('stalled')
   results.push(b.wins.map(w=>[w.k,w.special]))
  }
  plays.push(results)
 }
 rows.push(plays)
 writeFileSync('qa/update/rounds.json',JSON.stringify(rows))
 console.log(m.name,plays.flat(2).length,'/',N*rounds)
}
