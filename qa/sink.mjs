// How deep the pads sink into the held prize (share of its half width) and how far it leans from how it stood, per machine.
// node qa/sink.mjs   (env N, M)
const {Board,machines,step,pads}=await import('../src/sim.js')
const deg=r=>Math.round(r*180/Math.PI),N=+process.env.N||24
const med=a=>a.length?[...a].sort((x,y)=>x-y)[a.length>>1]:NaN,q=(a,p)=>a.length?[...a].sort((x,y)=>x-y)[Math.min(a.length-1,Math.floor(a.length*p))]:NaN
for(const id of (process.env.M||'0,1,2,3,4,5').split(',').map(Number)){
 const deep={},at=[[],[],[],[]],lean0=[],res={},centred=[]
 for(let k=0;k<N;k++){
  const b=new Board(machines[id],37+k*11),c=b.claw
  for(let i=0;i<60;i++)b.update(step)
  const t=b.toys[(k*7)%b.toys.length],off=k%3?.25:.06
  b.aim(t.x+(k%2?1:-1)*off*t.r,t.z+((k>>1)%2?1:-1)*off*t.r)
  for(let i=0;i<360;i++)b.update(step)
  b.drop(0,37+k)
  let n=0,lt=0,done=[0,0,0,0]
  const up=h=>deg(Math.acos(Math.max(-1,Math.min(1,h.R[4]))))
  while(b.phase!=='aim'&&n<4000){b.update(step);n++
   const h=b.held
   if(h&&(b.phase==='lift'||b.phase==='carry')){
    if(!lt)lean0.push(up(h))
    lt+=step
    ;[.2,.5,.9,1.6].forEach((w,i)=>{if(!done[i]&&lt>=w){done[i]=1;at[i].push(up(h))}})
    for(const x of b.contacts)if(x.toy===h){const key=x.finger<3?x.part:'hub';(deep[key]??=[]).push(x.depth/h.r)}
   }
  }
  const key=b.wins.length?'win':(b.miss||'').slice(0,4);res[key]=(res[key]||0)+1
 }
 console.log(machines[id].name.padEnd(7),'sink/r med(p95):',Object.entries(deep).map(([k,v])=>`${k} ${med(v).toFixed(2)}(${q(v,.95).toFixed(2)})`).join(' '),'| tilt from vertical: start',med(lean0),'| .2s',med(at[0]),'.5s',med(at[1]),'.9s',med(at[2]),'1.6s',med(at[3]),`(p25 at .5s ${q(at[1],.25)}, p75 ${q(at[1],.75)})`,JSON.stringify(res))
}
