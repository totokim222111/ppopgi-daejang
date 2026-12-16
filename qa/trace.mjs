// Prints one play as a table. node qa/trace.mjs [machine] [mode] [seed] [dx] [dz] [hold]
import {Board,machines,step} from '../src/sim.js'
const [id=1,mode=0,seed=37,dx=0,dz=0,hold]=process.argv.slice(2).map(Number)
const b=new Board(machines[id],seed,null,(e,B)=>{if(!['seek','settle','aim'].includes(e))console.log('   >',e,e==='loose'?B.miss:'')})
if(process.env.SOLO){
 b.toys.length=0;b.spawn(process.env.SOLO,+(process.env.TX||0),.6,+(process.env.TZ||0))
 b.place(b.toys[0],{rx:+(process.env.RX||0),ry:+(process.env.RY||0),rz:+(process.env.RZ||0)})
 for(let i=0;i<240;i++)b.physics(step,true)
}
const every=+(process.env.EVERY||12),from=+(process.env.FROM||1e9),to=+(process.env.TO||0)
const t=b.pick(b.claw,30)
console.log('toys',b.toys.length,'target',t.k,[t.x,t.y,t.z].map(v=>+v.toFixed(2)),'eb',t.eb.toFixed(2),'top y',Math.max(...b.toys.map(v=>v.y)).toFixed(2))
b.aim(t.x+dx,t.z+dz)
for(let i=0;i<120*+(process.env.WAIT||2.5);i++)b.update(step)
b.drop(mode,seed)
if(hold)b.hold=hold
console.log('strong',b.strong,'hold',b.hold.toFixed(2))
let last=''
for(let i=0;i<2400&&b.phase!=='aim';i++){
 b.update(step)
 const now=i/120,dump=now>=from&&now<=to
 if(b.phase!==last||i%every===0||dump){
  last=b.phase;const c=b.claw,h=b.held||b.hit
  console.log((i/120).toFixed(2).padStart(5),b.phase.padEnd(6),'root',c.x.toFixed(2),c.y.toFixed(2),c.z.toFixed(2),'slack',c.slack.toFixed(2),'lean',(c.lean*57.3).toFixed(0),'T',c.tension.toFixed(2),'cl',c.closed.toFixed(2),c.f.map(v=>v.toFixed(2)).join('/'),'pw',c.power.toFixed(2),'coil',b.coil.toFixed(2),
   'held',b.held?b.held.k:'-',h?'toy '+[h.x,h.y,h.z].map(v=>v.toFixed(2)).join(' ')+' f'+h.fingers+' g'+(h.grip/b.m.weight).toFixed(2)+' rot '+[h.rx,h.ry,h.rz].map(v=>v.toFixed(1)).join(' '):'',' n',b.contacts.length)
  if(dump)for(const k of b.contacts)console.log('        f'+k.finger,k.part.padEnd(6),'at',[k.point.x-k.toy.x,k.point.y-k.toy.y,k.point.z-k.toy.z].map(v=>v.toFixed(2)).join(' '),'n',[k.normal.x,k.normal.y,k.normal.z].map(v=>v.toFixed(2)).join(' '),'d',k.depth.toFixed(3),'N',(k.force/b.m.weight).toFixed(2),k.slip?'slip':'stick')
 }
}
console.log('end',b.phase,'wins',b.wins.map(w=>w.name),'miss',b.miss)
