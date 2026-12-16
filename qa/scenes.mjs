// Staged plays for the physics tests: a bare cabinet with chosen prizes, one fixed seed, scripted input.
// node qa/scenes.mjs prints every scene the tests assert on.
import {Board,machines,step} from '../src/sim.js'
// toys: [kind,x,z,{rx,ry,rz}?]. Prizes are dropped in, posed and left to settle for two seconds.
export function stage(id,seed,toys){
 const b=new Board(machines[id],seed);b.toys.length=0
 for(const [k,x,z,pose] of toys){b.spawn(k,x,.6,z);b.place(b.toys.at(-1),pose||{rx:0,ry:0,rz:0})}
 for(let i=0;i<240;i++)b.physics(step,true)
 // A fresh board parks the claw beside its own top prize; a staged one always starts from the same spot.
 const c=b.claw;c.cx=c.mx=.08;c.cz=c.mz=.02;b.park()
 return b
}
// Aims at x,z, pays for one play and follows the first prize. hold fixes the holding voltage of the round;
// steer carries a caught prize to that point by hand and lets go once the head has stopped swinging.
export function play(b,{x,z,mode=0,seed=37,hold,steer,lag}){
 const log={held:false,lift:0,tilt:0,fingers:0,over:0,lean:0,slack:0,events:[],begun:0,ended:0,parts:new Set()}
 b.emit=e=>log.events.push(e)
 b.onContact=(info,begin)=>{if(begin){log.begun++;log.parts.add(info.finger+':'+info.part)}else log.ended++}
 b.aim(x,z);for(let i=0;i<300;i++)b.update(step)
 b.drop(mode,seed);if(hold!=null){b.hold=hold;b.strong=hold>.8}
 // Scenes fix the reel's run-on after the slack switch too: the board's usual delay unless the scene asks for a sticking switch.
 b.lag=lag??b.m.lag
 const toy=b.toys[0],y0=toy?.y
 for(let i=0;i<3600&&b.phase!=='aim';i++){
  let dx=0,dz=0
  if(steer&&b.phase==='carry'&&b.held){
   const ex=steer.x-b.claw.cx,ez=steer.z-b.claw.cz,d=Math.hypot(ex,ez)
   if(d>.06){dx=ex/d;dz=ez/d}else if(Math.hypot(b.claw.vx,b.claw.vz)<.1&&b.claw.lean<.08)b.release()
  }
  b.update(step,dx,dz)
  const c=b.claw
  if(b.phase==='lower'||b.phase==='close'){log.lean=Math.max(log.lean,c.lean);log.slack=Math.max(log.slack,c.slack)}
  if(!toy)continue
  if(b.held===toy){
   log.held=true;log.lift=Math.max(log.lift,toy.y-y0);log.tilt=Math.max(log.tilt,Math.hypot(toy.rx,toy.rz))
   let n=0;for(let f=0;f<3;f++)n+=toy.fingers>>f&1
   log.fingers=Math.max(log.fingers,n)
  }
  // Height of the prize's underside while it is over the chute.
  if(toy.x<-.93&&toy.z>.46&&!toy.out)log.over=Math.max(log.over,toy.y-toy.eb)
 }
 return log
}
export const scenes={
 centre:()=>{const b=stage(1,37,[['rakko',0,0]]),t=b.toys[0];return {b,log:play(b,{x:t.x,z:t.z,hold:.9})}},
 weak:()=>{const b=stage(1,37,[['rakko',0,0]]),t=b.toys[0];return {b,log:play(b,{x:t.x,z:t.z,hold:.25})}},
 offset:()=>{const b=stage(1,37,[['rakko',0,0]]),t=b.toys[0];return {b,log:play(b,{x:t.x+.26,z:t.z,hold:.56})}},
 // Half a prize width towards the player, on a play where the slack switch sticks (three times the usual run-on):
 // the hub comes down on the otter's lap and the reel keeps paying out.
 edge:()=>{const b=stage(1,37,[['rakko',0,0]]),t=b.toys[0];return {b,log:play(b,{x:t.x,z:t.z+.5,hold:.4,lag:.22})}},
 empty:()=>{const b=stage(1,37,[['rakko',0,0]]);return {b,log:play(b,{x:1.3,z:-.9,hold:.9})}},
 stack:()=>{const b=stage(1,37,[['rakko',0,0],['snorlax',1.1,-.2]]),t=b.toys[0],o=b.toys[1];return {b,base:o,log:play(b,{x:t.x,z:t.z,hold:.95,steer:{x:o.x,z:o.z}})}}
}
if(process.argv[1]?.endsWith('scenes.mjs'))for(const k in scenes){
 const {b,log}=scenes[k](),t=b.toys[0]
 console.log(k.padEnd(7),'wins',b.wins.length,'miss',(b.miss||'-').padEnd(14),'held',log.held,'lift',log.lift.toFixed(2),'tilt',log.tilt.toFixed(2),'fingers',log.fingers,
  'over',log.over.toFixed(2),'lean',log.lean.toFixed(2),'slack',log.slack.toFixed(2),'contacts',log.begun+'/'+log.ended,'toy',t?[t.x,t.y,t.z].map(v=>v.toFixed(2)).join(' '):'out')
}
