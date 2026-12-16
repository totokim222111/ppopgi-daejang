import {Board,machines,step} from '../src/sim.js'
for(let m of machines){
 const sum=[]
 for(let mode=0;mode<4;mode++){
  let cost=0,earn=0,count=0,goal=0,unpaid=0,bonus=0
  for(let i=0;i<24;i++){
   let seed=123457*(27+i)+mode*531241
   let b=new Board(m,seed)
   for(let j=0;j<40;j++)b.update(step)
   unpaid+=b.wins.length
   let best=b.toys.filter(t=>!t.out).sort((u,v)=>(u.x*.6-u.z*.65-u.y)-(v.x*.6-v.z*.65-v.y))[0]
   if(mode)b.aim(best.x,best.z)
   b.drop(mode,seed)
   bonus+=+b.strong
   for(let j=0;j<1000&&b.phase!=='aim';j++)b.update(step)
   earn+=b.wins.reduce((a,t)=>a+t.price,0);count+=b.wins.length;goal+=+(b.wins.length>0);cost+=m.cost
  }
  sum.push({mode,count,goal,unpaid,bonus,gain:earn-cost})
 }
 console.log(m.name,sum)
}
