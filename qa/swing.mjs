// What the swing costs: the same player drops once the head hangs still, and again the moment the trolley stops.
// The player picks a prize the claw can stand over, with no taller neighbour in the way of the fingers, near the chute.
// node qa/swing.mjs   (env M = machine ids, SEEDS, FROM, PLAYS, MODE, H = seconds of stick before the drop, WAIT = seconds after it)
const {Board,machines,step,clamp}=await import(process.env.SIM||'../src/sim.js')
const env=(k,v)=>+(process.env[k]??v),seeds=env('SEEDS',12),from=env('FROM',0),plays=env('PLAYS',20),H=env('H',.4),mode=env('MODE',0)
const waits=(process.env.WAIT||'3,0.1').split(',').map(Number)
// Height of the pile at a point, and how far it stands above the middle of a prize where the open fingers come down.
const pile=(b,x,z)=>Math.max(0,...b.toys.filter(u=>!u.out).map(u=>{const d=Math.hypot(u.x-x,u.z-z)/u.r;return d<1?u.y+u.eb*Math.sqrt(1-d*d):0}))
const snag=(b,t)=>{let h=0;for(let i=0;i<12;i++){const a=i*Math.PI/6,q=.42*b.m.scale;h=Math.max(h,pile(b,t.x+q*Math.cos(a),t.z+q*Math.sin(a))-t.y)}return h}
// `tried` counts the misses on each prize: nobody goes for the same stubborn one all evening.
export const choose=(b,tried=new Map())=>b.toys.filter(t=>{
 const l=b.lim,x=clamp(t.x,-l.x,l.x),z=clamp(t.z,-l.z,l.z)
 return !t.out&&Math.hypot(t.x-x,t.z-z)<.15*t.r&&b.pick({x,z})===t
}).map(t=>[2*snag(b,t)+.15*Math.hypot(t.x+1.56,t.z-1.08)+.6*(tried.get(t)||0),t]).sort((u,v)=>u[0]-v[0])[0]?.[1]
for(const id of (process.env.M||'0,1,2,3,4,5').split(',').map(Number)){
 const m=machines[id],speed=m.rig.speed||1.7,row=[]
 for(const wait of waits){
  let wins=0,held=0,swing=0,lean=0,n=0
  for(let s=0;s<seeds;s++){
   const seed=123457*(27+from+s)+mode*531241,b=new Board(m,seed),c=b.claw,tried=new Map()
   for(let j=0;j<40;j++)b.update(step)
   for(let k=0;k<plays;k++){
    const t=choose(b,tried)||b.toys[0],dx=[1,-1,0,0][k%4],dz=[0,0,1,-1][k%4]
    // Stand one push away, let everything settle, then steer onto the prize with the stick.
    // The head never hangs dead under the trolley; a player goes by the head, so the trolley stops that much short.
    b.aim(t.x-dx*speed*H,t.z-dz*speed*H);for(let j=0;j<240;j++)b.update(step)
    b.aim(c.mx-c.x+t.x-dx*speed*H,c.mz-c.z+t.z-dz*speed*H);for(let j=0;j<240;j++)b.update(step)
    for(let j=0;j<Math.round(H*120);j++)b.update(step,dx,dz)
    for(let j=0;j<Math.round(wait*120);j++)b.update(step)
    b.drop(mode,seed+k*7919);n++
    let got=false,top=0,off=0,tilt=Math.acos(clamp(t.R?t.R[4]:Math.cos(t.rx)*Math.cos(t.rz),-1,1)),y=t.y
    for(let j=0;j<3600&&b.phase!=='aim';j++){
     const p=b.phase;b.update(step);got||=!!b.held
     if(p==='lower'&&b.phase==='close')swing+=off=Math.hypot(c.x-t.x,c.z-t.z)/t.r
     if(b.phase==='close')top=Math.max(top,c.lean)
    }
    if(process.env.RAW)console.log(JSON.stringify({id,wait,k:t.k,off:+off.toFixed(2),tilt:+tilt.toFixed(2),lean:+top.toFixed(2),held:+got,won:b.wins.length,miss:b.miss.slice(0,4),hold:+b.hold.toFixed(2)}))
    if(!b.wins.length)tried.set(t,(tried.get(t)||0)+1)
    lean+=top;held+=got;wins+=b.wins.length
   }
  }
  row.push({wait,n,wins:wins/n,held:held/n,swing:swing/n,lean:lean/n*57.3})
 }
 if(process.env.JSON)console.log(JSON.stringify({id,row}))
 else console.log(m.name.padEnd(7),row.map(r=>`after ${r.wait}s: won ${(r.wins*100).toFixed(1)}%  caught ${(r.held*100).toFixed(0)}%  landed ${r.swing.toFixed(2)} r off  lean ${r.lean.toFixed(0)}°`).join('   |   '))
}
