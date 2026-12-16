import {Board,machines,step} from '../src/sim.js'
const N=+(process.env.N||24),modes=(process.env.MODES||'0,1,2,3').split(',').map(Number),only=process.env.M?process.env.M.split(',').map(Number):null
const t0=Date.now()
for(const m of machines){
 if(only&&!only.includes(m.id))continue
 for(const mode of modes){
  let carried=0,knocked=0,wins=0,multi=0,strong=0,sw=0,time=0,wild=0,lean=0,msg={},unpaid=0,tall=0
  for(let i=0;i<N;i++){
   const seed=123457*(27+i)+mode*531241
   const b=new Board(m,seed)
   for(let j=0;j<40;j++)b.update(step)
   unpaid+=b.wins.length
   const best=b.toys.filter(t=>!t.out).sort((u,v)=>(u.x*.6-u.z*.65-u.y)-(v.x*.6-v.z*.65-v.y))[0]
   if(mode)b.aim(best.x,best.z)
   for(let j=0;j<240;j++)b.update(step)
   b.drop(mode,seed);if(process.env.HOLD){b.hold=+process.env.HOLD;b.strong=false}strong+=+b.strong
   let j=0,far=0,tip=0;const was=new Set(),gone=new Set(),start=new Map(b.toys.map(t=>[t,[t.x,t.y,t.z]]))
   for(;j<3600&&b.phase!=='aim';j++){
    b.update(step)
    for(const t of b.toys)far=Math.max(far,Math.hypot(t.vx,t.vz))
    if(b.phase==='close')tip=Math.max(tip,b.claw.lean)
    if(b.held&&(b.phase==='carry'))was.add(b.held)
    for(const t of b.toys)if(t.out&&!gone.has(t)){gone.add(t);if(was.has(t))carried++;else{knocked++;if(process.env.WHO)console.log('   knocked',m.name,i,b.phase,t.k,start.get(t)?.map(v=>v.toFixed(2)).join(' '))}}
   }
   time+=j/120;if(far>7)wild++;if(tip>.6)lean++
   if(b.wins.length){wins++;if(b.strong)sw++;if(b.wins.length>1)multi++}
   const k=b.wins.length?'win':b.miss||'-';msg[k]=(msg[k]||0)+1
   tall=Math.max(tall,...b.toys.map(t=>t.y+t.eb))
  }
  console.log(m.name.padEnd(8),'mode',mode,'wins',String(wins).padStart(2),'/',N,'strong',strong,'(won',sw+')','carried',carried,'knocked',knocked,'multi',multi,'unpaid',unpaid,'t',(time/N).toFixed(1),'wild',wild,'lying',lean,'top',tall.toFixed(2),JSON.stringify(msg))
 }
}
console.log('ms',Date.now()-t0)
