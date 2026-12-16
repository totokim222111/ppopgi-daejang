// Win rate against holding voltage, per machine: node qa/sweep.mjs  (env N, HOLDS, M, MODE)
import {Board,machines,step} from '../src/sim.js'
const N=+(process.env.N||24),holds=(process.env.HOLDS||'.1,.18,.26,.36,.5,.7,.95').split(',').map(Number),mode=+(process.env.MODE||0)
const only=process.env.M?process.env.M.split(',').map(Number):null
for(const m of machines){
 if(only&&!only.includes(m.id))continue
 const row=[]
 for(const hold of holds){
  let wins=0
  for(let i=0;i<N;i++){
   const seed=123457*(27+i)+mode*531241,b=new Board(m,seed,null,()=>{})
   for(let j=0;j<40;j++)b.update(step)
   if(mode){const t=b.toys.filter(t=>!t.out).sort((u,v)=>(u.x*.6-u.z*.65-u.y)-(v.x*.6-v.z*.65-v.y))[0];b.aim(t.x,t.z)}
   for(let j=0;j<240;j++)b.update(step)
   b.drop(mode,seed);b.hold=hold;b.strong=false
   for(let j=0;j<3600&&b.phase!=='aim';j++)b.update(step)
   wins+=b.wins.length?1:0
  }
  row.push(hold+':'+wins)
 }
 console.log(m.name.padEnd(8),row.join('  '))
}
