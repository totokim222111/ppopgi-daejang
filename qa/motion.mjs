// Motion sheet: the same quantities that are read off real footage, measured on the simulation.
// node qa/motion.mjs [machine id] [seed]      angles in degrees, lengths in cabinet widths (2W) unless marked u
import {Board,machines,step,W,TOP,REST} from '../src/sim.js'
const id=+(process.argv[2]??1),seed=+(process.argv[3]??37),m=machines[id]
const deg=r=>r*180/Math.PI,f=(v,n=2)=>(+v).toFixed(n),wide=2*W
const cable=c=>Math.atan2(Math.hypot(c.sx-c.cx,c.sz-c.cz),TOP-c.sy)
// Turning points of a signal sampled every step.
function swings(xs){
 const out=[]
 for(let i=2;i<xs.length;i++){const a=xs[i-1]-xs[i-2],b=xs[i]-xs[i-1];if(a*b<0&&Math.abs(xs[i-1])>1e-5)out.push([(i-1)*step,xs[i-1]])}
 return out
}
// Measured from where the head comes to rest (mean of the last two seconds): a worn eye hangs it a little to one side.
function report(name,raw,unit){
 const rest=raw.slice(-240).reduce((a,v)=>a+v,0)/240,xs=raw.map(v=>v-rest)
 const s=swings(xs).filter(([,v])=>Math.abs(v)>unit*.0002)
 if(s.length<3){console.log(' ',name,'no swing');return}
 const period=2*(s.at(-1)[0]-s[0][0])/(s.length-1),first=Math.abs(s[0][1])
 const third=s.find(([,v])=>Math.abs(v)<first/3),tenth=s.find(([,v])=>Math.abs(v)<first/10)
 console.log(' ',name,'period',f(period),'s  first',f(first/unit*100,1)+'%','  below 1/3 after',third?f(third[0]-s[0][0])+' s ('+Math.round((third[0]-s[0][0])/period*2)/2+' swings)':'never','  below 1/10 after',tenth?f(tenth[0]-s[0][0])+' s':'never (in '+f(xs.length*step,1)+' s)')
}
console.log(m.name,'seed',seed,'  1 u =',m.unit,'m, width',f(wide*m.unit),'m')

// A. travel under the stick: 0.8 s to the right, stop, then eight seconds of watching.
{
 const b=new Board(m,seed),c=b.claw
 for(let i=0;i<120;i++)b.update(step)
 let t95=0,lag=0,spin0=c.angle,vmax=0
 for(let i=0;i<96;i++){b.update(step,1,0);vmax=Math.max(vmax,c.vx);if(!t95&&c.vx>.95*vmax&&i>3&&c.vx>1)t95=(i+1)*step;lag=Math.max(lag,cable(c))}
 const spinMove=c.angle-spin0
 let stop=0
 const ys=[],yaw=[],fing=[]
 for(let i=0;i<960;i++){b.update(step);if(!stop&&Math.abs(c.vx)<.01)stop=(i+1)*step;ys.push(c.y);yaw.push(c.angle);fing.push(c.f[0])}
 console.log('A travel   top speed',f(vmax),'u/s =',f(vmax/wide),'widths/s =',f(vmax*m.unit),'m/s   to 95%',f(t95),'s   stop in',f(stop),'s   cable lag',f(deg(lag),1)+'°')
 console.log('  yaw while moving',f(deg(spinMove),1)+'°','  yaw in 8 s after stop: range',f(deg(Math.max(...yaw)-Math.min(...yaw)),1)+'°','  net',f(deg(yaw.at(-1)-yaw[0]),1)+'°')
 console.log('  head height bob after stop',f((Math.max(...ys)-Math.min(...ys))/m.scale,3),'claw u   open finger play',f(Math.max(...fing)-Math.min(...fing),3))
}
// B. sway: half a second of stick, then eight seconds of watching the head against the trolley. After .8 s the swing from
// setting off and the one from stopping cancel on the small machines, whose pendulum takes just that long.
{
 const b=new Board(m,seed),c=b.claw,xs=[]
 for(let i=0;i<120;i++)b.update(step)
 for(let i=0;i<60;i++)b.update(step,1,0)
 for(let i=0;i<960;i++){b.update(step);xs.push(c.x-c.mx)}
 report('B sway',xs,wide)
}
// C–K: one play on the middle prize.
{
 const b=new Board(m,seed),c=b.claw,log={},mark=(k,v)=>{if(!(k in log))log[k]=v}
 for(let i=0;i<120;i++)b.update(step)
 b.drop(0,seed)
 let last='',t0=0,prev={...c},n=0
 const dur={},yawAt={},ymin={y:9},bob=[],sway=[],tiltMax={lower:0,close:0},openAt={}
 let landT=0,liftTop=0,topY=[],relT=0,relY=[],fingerMove=null,closedPrev=0
 const closing=[],opening=[]
 while(b.phase!=='aim'&&n<6000){
  b.update(step);n++
  const t=n*step
  if(b.phase!==last){if(last)dur[last]=t-t0;yawAt[b.phase]=c.angle;last=b.phase;t0=t}
  if(b.phase==='lower'){if(c.tension<.5&&!landT&&t-t0>.15)landT=t;tiltMax.lower=Math.max(tiltMax.lower,c.lean)}
  if(b.phase==='close'){
   tiltMax.close=Math.max(tiltMax.close,c.lean)
   if(fingerMove===null&&c.closed>.02)fingerMove=t-t0
   closing.push(c.closed)
  }
  if(b.phase==='lift')bob.push(c.uy)
  if(b.phase==='carry')sway.push(Math.hypot(c.sx-c.cx,c.sz-c.cz))
  if(b.phase==='home'){relY.push(c.y);opening.push(c.closed);if(!openAt.t&&c.closed<.03)openAt.t=t-t0}
  closedPrev=c.closed
 }
 dur[last]=n*step-t0
 console.log('C descent  ',f(dur.lower),'s   reel speed',f(1.5),'u/s   yaw during descent',f(deg((yawAt.close??0)-(yawAt.lower??0)),1)+'°')
 console.log('D landing   slack switch delay',f(m.lag),'s   max tilt while lowering',f(deg(tiltMax.lower),1)+'°','  while closing',f(deg(tiltMax.close),1)+'°')
 const end=closing.at(-1)||0,at=closing.findIndex(v=>v>=.95*end),peak=Math.max(...closing)
 console.log('F closing   phase',f(dur.close),'s   fingers start',f(fingerMove??0),'s, 95% shut at',f((at+1)*step),'s   stop at',f(end),'  overshoot',f(peak-end,3))
 const low=opening.findIndex(v=>v<=.001),rebound=low<0?0:Math.max(...opening.slice(low,low+40))
 console.log('G lift     ',f(dur.lift),'s   yaw during lift',f(deg((yawAt.carry??yawAt.home)-(yawAt.lift??0)),1)+'°','  vertical speed ripple',f(Math.max(...bob)-Math.min(...bob.slice(30)),2),'u/s')
 if(sway.length)console.log('J carry    ',f(dur.carry),'s   max cable offset',f(Math.max(...sway)/wide*100,1)+'%','  yaw',f(deg((yawAt.home??0)-(yawAt.carry??0)),1)+'°')
 console.log('K release   fingers open in',f(openAt.t??0),'s   bounce back',f(rebound,3),'  head rise after release',f((Math.max(...relY.slice(0,60))-relY[0])/m.scale,3),'claw u   result',b.wins.length?'win':b.miss)
 console.log('  phases',Object.entries(dur).map(([k,v])=>k+' '+f(v)).join(' | '))
}
