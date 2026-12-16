// Resample whole recorded board sessions, never individual wins. Each block means a fresh cabinet.
import {readFileSync} from 'node:fs'
import {machines,prize,rng} from '../src/sim.js'
const results=JSON.parse(readFileSync('qa/update/rounds.json'))
const random=rng(9842),sample=rows=>rows[Math.floor(random()*rows.length)]
const payments=results.map((rows,i)=>{
 const m=machines[i]
 const values=rows.map(row=>row.map(items=>items.reduce((a,[k,s])=>a+prize(m,k,s).price,0)))
 const a=values.flat(),n=a.length
 console.log(m.name,n,'attempts',a.filter(Boolean).length,'paid',a.reduce((s,n)=>s+n,0)/(m.cost*n)*100,'% returned')
 return values
})
for(const initial of [10000,50000,100000]){
 let busted=0
 const lengths=[]
 for(let i=0;i<2000;i++){
  let cash=initial,plays=0
  while(cash>=500&&plays<initial/100){
   const m=sample(machines.filter(m=>m.cost<=cash))
   for(const sale of sample(payments[m.id])){
    if(cash<m.cost||plays>=initial/100)break
    cash+=sale-m.cost
    plays++
   }
  }
  if(cash<500)busted++
  lengths.push(plays)
 }
 lengths.sort((a,b)=>a-b)
 console.log(initial,'won, below 500 after',initial/100,'turns',busted,'/ 2000, median turns',lengths[999])
}
