// Pile at rest: run the prizes alone for ten seconds and report what moved.
import {Board,machines,step} from '../src/sim.js'
for(const m of machines){
 let fell=0,far=0,top=0,n=0
 for(let i=0;i<12;i++){
  const b=new Board(m,123457*(27+i))
  const from=b.toys.map(t=>[t.x,t.y,t.z])
  top=Math.max(top,...b.toys.map(t=>t.y+t.eb));n=b.toys.length
  for(let j=0;j<1200;j++)b.physics(step,false)
  b.toys.forEach((t,k)=>{if(t.out)fell++;else far=Math.max(far,Math.hypot(t.x-from[k][0],t.y-from[k][1],t.z-from[k][2]))})
 }
 console.log(m.name.padEnd(8),'toys',n,'top',top.toFixed(2),'fell in 10s (12 boards)',fell,'max drift',far.toFixed(3))
}
