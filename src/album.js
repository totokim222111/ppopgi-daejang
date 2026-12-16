import {catalog,tiers,albums,portrait,progress,stock} from './catalog.js'
import {money} from './sim.js'

// One native dialog and one focus scope for tabs, list and close control.
export function albumSheet(sheet,counts,initial){
 function show(cost,refocus=false){
  const {found,next,total,goals}=progress(counts,cost)
  const tabs=tiers.map(price=>{
   const p=progress(counts,price)
   return `<button data-tier="${price}" aria-pressed="${cost===price}">${money(price)} <small>${p.found} / ${p.total}</small></button>`
  }).join('')
  const milestones=goals.map(n=>`<li class="${found>=n?'reached':''}" ${next===n?'aria-current="step"':''}>${found>=n?'✓ ':''}${n===total?'완성':n+'종'}</li>`).join('')
  const dolls=albums[cost].map(k=>{
   const count=counts[k]||0
   return `<li class="${count?'owned':'missing'}"><img src="${portrait(k)}" alt=""><span>${catalog[k].name}</span>${count?`<b aria-label="${count}개 획득">×${count}</b>`:'<small class="sr-only">미수집</small>'}</li>`
  }).join('')
  const venues=stock.filter(s=>s[1]===cost).map(s=>s[0]).join(' · ')
  sheet.innerHTML=`<div class="tiers" role="group" aria-label="뽑기 요금">${tabs}</div>
   <section class="milestone" aria-label="수집 목표">
   <strong role="status">${!found?'첫 인형을 뽑아 보세요':next?next+'종까지 '+(next-found)+'종 남았어요':money(cost)+' 도감 완성!'}</strong>
   <ol>${milestones}</ol></section>
   <div class="venues">${venues}</div>
   <ul class="dolls" aria-label="${money(cost)} 인형 ${found}종 수집">${dolls}</ul>`
  for(const tab of sheet.querySelectorAll('[data-tier]'))tab.onclick=()=>show(Number(tab.dataset.tier),true)
  if(refocus)sheet.querySelector('[aria-pressed=true]').focus({preventScroll:true})
  sheet.scrollTop=0
 }
 show(initial)
}
