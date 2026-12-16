// A fresh pile for every attempt keeps the starting pose identical across changes.
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {Board,machines,step} from '../src/sim.js'
if(isMainThread){
 const n=Number(process.argv[2]||60)
 const rows=await Promise.all(machines.map(({id})=>new Promise((resolve,reject)=>{
  const w=new Worker(new URL(import.meta.url),{workerData:{id,n}})
  w.once('error',reject).once('message',resolve)
 })))
 const total=rows.reduce((sum,row)=>Object.fromEntries(Object.keys(row).map(k=>[k,(sum[k]||0)+row[k]])),{})
 for(const [i,row] of [...rows,total].entries()){
  const {attempts,grab,top,leaving,delivered,paid,opened}=row
  console.log(machines[i]?.name||'Total',{attempts,grab,top,leaving,delivered,paid,eased:row.eased,topToChute:(delivered/top).toFixed(3),opening:(opened/top).toFixed(3)})
 }
}else{
 const {id,n}=workerData,m=machines[id]
 const row={attempts:n,grab:0,top:0,leaving:0,delivered:0,paid:0,opened:0,eased:0}
 for(let j=0;j<n;j++){
  const seed=123457*(27+j),b=new Board(m,seed)
  const [t]=b.toys.filter(o=>Math.abs(o.x)<=b.lim.x&&Math.abs(o.z)<=b.lim.z).sort((a,b)=>b.y-a.y)
  b.aim(t.x,t.z)
  for(let k=0;k<340;k++)b.update(step)
  b.drop(0,seed)
  let topPrize,closed,min,carried=false
  for(let k=0;k<3000&&b.phase!=='aim';k++){
   b.update(step)
   if(b.topped&&b.phase==='lift'){
    if(closed===undefined){
     topPrize=b.held;closed=min=b.claw.closed
    }
    min=Math.min(min,b.claw.closed)
   }
   if(b.phase==='carry'&&!carried){
    carried=true
    if(topPrize&&b.held===topPrize)row.leaving++
   }
  }
  if(b.phase!=='aim')throw Error('stalled')
  if(b.caught)row.grab++
  if(topPrize){row.top++;if(b.apex!=null)row.eased++;row.opened+=closed-min;if(topPrize.out)row.delivered++}
  if(b.wins.length)row.paid++
 }
 parentPort.postMessage(row)
}
