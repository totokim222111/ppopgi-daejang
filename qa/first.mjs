// The first coin on a fresh board: the claw starts over the top prize and the player does not move it.
// node qa/first.mjs   (env N = boards per machine, M = machines, NUDGE = steps of stick before the drop)
import {Board,machines,step} from '../src/sim.js'
const deg=r=>Math.round(r*180/Math.PI),N=+process.env.N||16
const med=a=>a.length?[...a].sort((x,y)=>x-y)[a.length>>1]:NaN
const out=[]
for(const id of (process.env.M||'0,1,2,3,4,5').split(',').map(Number)){
 const lean=[],end=[],tips=[],abs=[],res={}
 for(let k=0;k<N;k++){
  const b=new Board(machines[id],37+k*11),c=b.claw
  for(let i=0;i<150;i++)b.update(step)
  const n0=+(process.env.NUDGE||0)
  for(let i=0;i<n0;i++)b.update(step,(k&1)?1:-1,(k&2)?.8:-.8)
  for(let i=0;i<240;i++)b.update(step)
  b.drop(0,37+k)
  let n=0,m=0,e=0,lt=0,R0=null,top=0
  while(b.phase!=='aim'&&n<4000){b.update(step);n++
   if(b.phase==='lower'||b.phase==='close')m=Math.max(m,c.lean)
   if(b.phase==='close')e=c.lean
   const h=b.held
   if(h&&b.phase==='lift'){
    if(!R0){R0=h.R.slice()}
    lt+=step
    if(lt>.6&&!top){top=1;abs.push(deg(Math.acos(Math.min(1,h.R[4]))));tips.push(deg(Math.acos(Math.min(1,h.R[1]*R0[1]+h.R[4]*R0[4]+h.R[7]*R0[7]))))}
   }
  }
  lean.push(deg(m));end.push(deg(e))
  const key=b.wins.length?'win':(b.miss||'').slice(0,4);res[key]=(res[key]||0)+1
 }
 out.push(machines[id].name.padEnd(7)+` lean [${lean}] med ${med(lean)} end ${med(end)} | prize from vertical at .6s [${abs}] med ${med(abs)} tipped ${med(tips)} `+JSON.stringify(res))
}
console.log(out.join('\n'))
