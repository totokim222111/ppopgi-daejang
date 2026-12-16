// Twenty plays in a row on the same board, always going for the prize nearest the chute.
// node qa/session.mjs [path to another sim.js]   (env PLAYS, SEEDS, FROM = first seed, M, MODES)
import {pathToFileURL} from 'node:url'
const {Board,machines,step}=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'../src/sim.js')
const plays=+(process.env.PLAYS||20),seeds=+(process.env.SEEDS||4),from=+(process.env.FROM||0)
const only=process.env.M?process.env.M.split(',').map(Number):null
for(const m of machines){
 if(only&&!only.includes(m.id))continue
 const row=[]
 for(let mode=0;mode<4;mode++){
  if(process.env.MODES&&!process.env.MODES.split(',').includes(''+mode))continue
  let wins=0,gain=0,first=0
  for(let s=0;s<seeds;s++){
   const seed=123457*(27+from+s)+mode*531241,b=new Board(m,seed)
   for(let j=0;j<40;j++)b.update(step)
   for(let n=0;n<plays;n++){
    const t=b.toys.filter(t=>!t.out).sort((u,v)=>(u.x*.6-u.z*.65-u.y)-(v.x*.6-v.z*.65-v.y))[0]
    if(t)b.aim(t.x,t.z)
    for(let j=0;j<300;j++)b.update(step)
    b.drop(mode,seed+n*7919)
    for(let j=0;j<3600&&b.phase!=='aim';j++)b.update(step)
    wins+=b.wins.length;gain+=b.wins.reduce((a,w)=>a+w.price,0)-m.cost
    if(n<5)first+=b.wins.length
   }
  }
  row.push(['집기','끌기','치기','후리기'][mode]+' '+wins+'/'+plays*seeds+' (첫 5판 '+first+'/'+5*seeds+') '+(gain>=0?'+':'')+gain)
 }
 console.log(m.name.padEnd(7),row.join(' | '))
}
