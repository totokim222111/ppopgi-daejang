// One entry per physical model. Price group, softness and relative mass are independent of rarity.
const sets={
 five:[
  ['pikachu','피카츄',3,.83,.92],['eevee','이브이',4,.89,.91],
  ['snorlax','잠만보',5,.76,1.1],['gengar','팬텀',2,.73,1.02],['jigglypuff','푸린',1,.95,.86]
 ],
 nine:[
  ['usagi','우사기',4,.95,.86],['momonga','모몽가',3,.88,.95],
  ['shisa','시사',4,.82,.98],['rakko','랏코',3,.79,1],['kani','카니',2,.8,.88],
  ['goblin','고블린',1,.9,.87],['armored','갑옷아저씨',5,.63,1.1],['kabutomushi','풍뎅이',2,.77,.86],
  ['hachiware','하치와레',3,.85,.94]
 ],
 arcade:[
  ['mario','마리오',3,.82,.94],['peach','피치공주',5,.82,1.05],
  ['toad','키노피오',2,.9,.89],['megaman','록맨',4,.74,1]
 ],
 crayon:[['shinchan','짱구',2,.87,.89],['buriburi','부리부리마왕',3,.8,.97]],
 legends:[
  ['kirby','커비',2,.94,.86],['koopa','엉금엉금',3,.81,1],['goomba','굼바',1,.78,.81],
  ['bowser','쿠파',5,.7,1.1],['link','링크',4,.78,.97],['marine','카봇 마린',2,.7,1.05],
  ['zealot','카봇 질럿',3,.72,1.02],['zeratul','제라툴',4,.81,.96],
  ['tassadar','태사다르',5,.74,1.05],['kerrigan','케리건',5,.68,1.08]
 ],
 royal:[['doll03','망토 공주',3,.82,.9],['doll05','꽃베일 공주',4,.86,.95],['doll06','흑왕관 공주',5,.83,1]]
}
export const catalog=Object.fromEntries(Object.entries(sets).flatMap(([set,rows])=>
 rows.map(([k,name,grade,soft,mass])=>[k,{k,set,name,grade,soft,mass}])))
const ids=set=>sets[set].map(row=>row[0])
const stars=['marine','zealot','zeratul','tassadar','kerrigan']
const mushroom=['mario','peach','toad','goomba','koopa','bowser']
const mix=['shinchan','buriburi','link','megaman',...ids('royal')]
export const stock=[
 ['포켓 키링',500,'#25dacf','mini',[...ids('five'),'kirby']],
 ['버섯 왕국',1000,'#ff6689','big',mushroom],
 ['랜덤박스',1000,'#9668fa','box',[...mushroom,...stars,...mix]],
 ['먼작귀 키링',500,'#4caaff','mini',ids('nine')],
 ['스타 점보',1000,'#fa9d30','tower',stars],
 ['스페셜 믹스',1000,'#fd7dc1','big',mix]
]
export const tiers=[500,1000]
export const albums=Object.fromEntries(tiers.map(cost=>[cost,stock.filter(s=>s[1]===cost&&s[3]!=='box').flatMap(s=>s[4])]))
export const portrait=k=>'/prizes/'+k+'.webp'
export function progress(counts,cost){
 const ids=albums[cost]
 const found=ids.filter(k=>counts[k]>0).length
 const goals=[1,5,10,ids.length]
 return {found,goals,total:ids.length,next:goals.find(n=>n>found)}
}
export function collect(counts,item){
 const previous=counts[item.k]||0
 counts[item.k]=previous+1
 if(previous)return ''
 const {found,goals,total}=progress(counts,item.cost)
 return found===total?'모두 수집!':goals.includes(found)?found+'종 달성!':'첫 수집'
}

// Migrate the previous collection in-place once, keeping the wallet's total value.
export function upgradeSave(data){
 let credit=0
 data.bag=data.bag.filter(item=>{
  if(Object.hasOwn(catalog,item.k))return true
  credit+=item.price
  return false
 })
 data.cash+=credit
 for(const [id,board] of Object.entries(data.boards)){
  if(!stock[id]||!board.toys?.every(item=>stock[id][4].includes(item.k)))delete data.boards[id]
 }
 if(!data.collection){
  data.collection={}
  for(const item of data.bag)data.collection[item.k]=(data.collection[item.k]||0)+1
 }
 return credit
}
