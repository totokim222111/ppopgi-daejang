import {budgets,canResume,readBest,saveBest} from './records.js'
import {albumSheet} from './album.js'
import {collect,portrait,upgradeSave} from './catalog.js'
import {icon} from './icons.js'
import {Board,machines,newGame,money,net,step,clamp} from './sim.js'
import {audio,toggle,on,tone,servo,jingle,clack,glass,coin,cabinetSound} from './sound.js'
import {Screen,artwork} from './stage.js'
import {android,compact,recovered,setQuality,checkHighQuality} from './quality.js'
import {loadCast} from './cast.js'
import {Hall} from './hall.js'
import {loadToys,releaseToys} from './toys.js'
import {Cabinet} from './machine.js'

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const title=$('#title'),start=$('#start'),game=$('#game'),hud=$('#hud'),bag=$('#bag'),last=$('#last'),dialog=$('#modal'),sheet=$('.sheet'),loading=$('#loading'),drop=$('#drop'),enter=$('#enter'),stick=$('#stick')
const album=$('#album'),refill=$('#refill'),quality=$('#quality')
let collection={},credit=0
const SAVE='ppopgi-save-v1'
let budget=budgets[0],save,legacy=0,canSave=true
const best={}
try{
 for(const amount of budgets)best[amount]=readBest(localStorage,amount)
 legacy=Number(localStorage.ppopgiRecord)||0
 const data=JSON.parse(localStorage.getItem(SAVE))
 if(data&&Array.isArray(data.bag)&&data.boards&&Number.isFinite(data.cash)&&budgets.includes(data.start)){
  credit=upgradeSave(data)
  collection=data.collection
  if(canResume(data))save=data
  best[data.start]=saveBest(localStorage,data)
 }else if(data?.collection)collection=data.collection
}catch{canSave=false}
let screen,hall,board,cab,playing=false,worldReady,g,freeze=false,toastTime=0,gameTime=0,acc=0,lastFrame=0,look=null,ptr=null,stickX=0,stickZ=0,near=null,previousFocus,spentTime=0
const keys=new Set()
const timer=$('#timer'),seconds=$('#seconds'),aimSeconds=20
let dropAt=null
// Use elapsed time, independent of rendering speed and the capped physics step.
function nowMs(){return import.meta.env.DEV&&freeze?Math.round(gameTime*1000):performance.now()}
function ready(){return board?.phase==='aim'&&dropAt===null}
function saveNow(){
 if(!g)return
 best[g.start]=Math.max(0,best[g.start]??0,net(g))
 save=canResume(g)?g:null
 if(board&&board.phase==='aim')g.boards[board.m.id]=board.serialize()
 try{
  best[g.start]=saveBest(localStorage,g)
  localStorage.setItem(SAVE,JSON.stringify(save||{collection}))
 }catch{canSave=false}
}
function clearInput(){
 keys.clear();look=null;ptr=null;stickX=stickZ=0;$('#knob').style.transform=''
 servo(0)
}
function toast(str,seconds=1.65){
 $('#toast').textContent=str;$('#toast').hidden=!str;toastTime=seconds
}
function showDialog(title,inner,isAlbum=false){
 clearInput()
 dialog.classList.toggle('album',isAlbum);sheet.scrollTop=0
 $('#dialog-title').textContent=title;sheet.innerHTML=inner
 if(!dialog.open){previousFocus=document.activeElement;dialog.showModal()}
 dialog.scrollTop=0
}
function hide(){
 dialog.close()
 if(previousFocus?.matches('button')&&previousFocus.offsetWidth&&previousFocus.closest('dialog')===null)previousFocus.focus({preventScroll:true})
 clearInput()
}
album.onclick=()=>{
 if(!loading.hidden||dialog.open||(board&&!ready()))return
 showDialog('인형 도감','',true)
 albumSheet(sheet,collection,board?.m.cost??500)
}
function dismiss(){
 const finished=!!$('#retry')
 hide()
 if(finished)goTitle()
}
$('.exit').onclick=dismiss
dialog.oncancel=e=>{e.preventDefault();dismiss()}
dialog.onclick=e=>{if(e.target===dialog&&e.clientX<dialog.getBoundingClientRect().left)dismiss()}
function account(){
 $('#cash').textContent=money(g.cash);$('#count').textContent=g.bag.length
 bag.ariaLabel='가방 '+g.bag.length+'개'
}
function picker(){
 const resume=canResume(save)
 $('#startmoney').hidden=!!resume;$('#new').hidden=!resume;last.hidden=!resume
 if(resume)last.textContent=money(save.cash)+'  ·  인형 '+save.bag.length+'개'
 start.querySelector('span').textContent=resume?'이어하기':'게임 시작'
}
function selectCash(b){
 budget=Number(b.dataset.cash)
 for(let v of $$('.options button'))v.setAttribute('aria-pressed',b===v)
 tone(625,.13,883)
}
for(let el of $$('.options button'))el.onclick=()=>selectCash(el)
function audioButton(){
 const el=$('#sound')
 el.innerHTML=icon(on?'sound':'mute')
 el.ariaLabel=on?'소리 끄기':'소리 켜기'
}
audioButton()
$('#sound').onclick=()=>{toggle();audioButton();tone()}
$('#new').onclick=()=>{
 showDialog('새로 시작할까요?','<p class="center">새 게임을 시작하면 지금의 잔액과 인형은 사라져요.<br>인형 도감과 최고 수익 기록은 남습니다.</p><button class="primary" id="reset">시작 자금 다시 고르기</button>')
 $('#reset').onclick=()=>{
  save=null;credit=0
  try{localStorage.setItem(SAVE,JSON.stringify({collection}))}catch{canSave=false}
  picker();hide()
 }
}
function personalBests(){
 const rows=budgets.map(amount=>{
  const peak=best[amount]
  return '<tr data-budget="'+amount+'"><th scope="row">'+money(amount)+'</th>'+(peak==null?'<td class="unplayed">미도전</td>':'<td>'+money(peak)+'</td>')+'</tr>'
 }).join('')
 const previous=legacy>0
  ?'<p class="previous">이전 통합 최고 순수익 · '+money(legacy)+'</p>':''
 return '<table class="scores"><thead><tr><th>시작 자금</th><th>최고 순수익</th></tr></thead><tbody>'+rows+'</tbody></table>'+previous
}
$('#records').onclick=()=>showDialog('개인 기록',personalBests()+
 '<p class="note">'+(canSave?'현금과 가방 판매가를 더한 뒤 시작 자금을 뺀 값이에요. 이 브라우저에 저장돼요.':'현재 브라우저에서 기록을 저장할 수 없어요.')+'</p>')
function help(){
 const keyboard=matchMedia('(pointer:fine)').matches
 showDialog('게임 방법',
 '<p>인형을 모아 보세요. 가방에 있는 인형을 팔면 다시 도전할 수 있어요. 게임 속 원화는 실제 돈으로 바꿀 수 없어요.</p>'+
 '<h3>뽑기방</h3><p>기계를 누르면 그 앞으로 걸어가요. 조이스틱으로 직접 걸어간 뒤 입장할 수도 있어요. '+(keyboard?'WASD 또는 방향키로 이동하고 E로 입장해요.':'')+'</p>'+
 '<h3>동전 넣기</h3><p>동전을 넣으면 한 판 요금이 빠져나가고 '+aimSeconds+'초가 시작돼요. 조이스틱으로 집게를 움직이세요. '+(keyboard?'방향키나 WASD로 움직이고, 스페이스바로 동전을 넣거나 뽑을 수 있어요.':'')+'</p>'+
 '<h3>뽑기</h3><p>뽑기를 누르거나 시간이 끝나면 그 자리에서 집게가 내려가요. 집게가 출구까지 자동으로 이동해 인형을 놓아요. 화면을 끌면 옆에서, 카메라 버튼을 누르면 위에서 볼 수 있어요.</p>'+
 '<h3>인형 채우기</h3><p>인형이 줄면 자동으로 조금씩 채워져요. 동전을 넣기 전에 인형 채우기를 누르면 이 기계만 무료로 가득 채우고 위치를 섞어요.</p>'+
 '<h3>인형 도감</h3><p>500원 키링 15종과 1,000원 인형 18종을 모아요. 랜덤박스도 1,000원 도감에 기록돼요. 판매하거나 새로 시작해도 도감에 남아요. '+(keyboard?'G로 도감, B로 가방을 열어요.':'')+'</p>'+
 '<h3>저장</h3><p>한 판이 끝날 때마다 이 브라우저에 자동 저장해요. 도중에 닫으면 이미 사용한 금액은 돌아오지 않아요.</p>'+
 '<button class="primary" id="ok">확인</button>')
 $('#ok').onclick=hide
}
$('#help').onclick=help
function inventory(){
 let total=g.bag.reduce((s,t)=>s+t.price,0)
 let list=g.bag.length?g.bag.map((t,i)=>'<div class="row"><img src="'+portrait(t.k)+'" alt=""><b>'+t.name+'<small>'+money(t.price)+'</small></b><button data-sell="'+i+'">판매</button></div>').join(''):'<img src="/prizes/kirby.webp" alt=""><p class="center">아직 가방이 비어 있어요.<br>출구로 떨어진 인형이 여기에 모여요.</p>'
 showDialog('내 가방',list+(total?'<button class="primary" id="sellall">모두 판매 · '+money(total)+'</button>':'')+
 '<h3>이번 게임</h3><div class="total">보유 현금 <em>'+money(g.cash)+'</em></div><div class="total">인형 포함 순수익 <em>'+money(net(g))+'</em></div><div class="total">뽑은 인형 <em>'+g.won+'개</em></div><h3>개인 기록</h3>'+personalBests())
 for(let btn of $$('[data-sell]'))btn.onclick=()=>{const t=g.bag.splice(Number(btn.dataset.sell),1)[0];sell(t.price)}
 if(total)$('#sellall').onclick=()=>{g.bag=[];sell(total)}
}
function sell(price){
 g.cash+=price;saveNow();account();jingle()
 if(g.bag.length)inventory()
 else{hide();toast('판매 완료  +'+money(price))}
}
bag.onclick=inventory
function victory(){
 const wins=board.wins
 if(!wins.length)return
 let cost=wins.reduce((a,t)=>a+t.price,0)
 jingle()
 showDialog(wins.length>1?wins.length+'개 동시 획득!':'뽑기 성공!',
 wins.map(t=>'<img class="reward" src="'+portrait(t.k)+'" alt=""><h2>'+t.name+'</h2><div class="achievement">'+money(t.cost)+' 도감 · '+(t.milestone||'누적 '+collection[t.k]+'개')+'</div>').join('')+
 '<div class="center"><button id="hold">가방에 보관</button></div><button id="cashout" class="primary">바로 판매 · '+money(cost)+'</button>')
 $('#hold').onclick=hide
 $('#cashout').onclick=()=>{g.bag.splice(-wins.length);sell(cost)}
}
function end(){
 const amount=g.start
 showDialog('자금을 다 썼어요','<img src="/prizes/snorlax.webp" alt=""><p class="center">'+g.plays+'번 도전해 인형 '+g.won+'개를 뽑았어요.</p>'+
  '<div class="total">시작 자금 <em>'+money(amount)+'</em></div><div class="total">최고 순수익 <em>'+money(best[amount]??0)+'</em></div>'+
  '<button id="retry" class="primary">다시 도전</button><button id="choose">시작 자금 다시 고르기</button>')
 $('#choose').onclick=dismiss
 $('#retry').onclick=()=>{
  hide()
  selectCash($('[data-cash="'+amount+'"]'))
  save=null;credit=0
  goHall()
  startGame()
 }
}
function qualityLabel(){
 quality.querySelector('span').textContent=compact?'저화질':'고화질'
 quality.setAttribute('aria-pressed',String(!compact))
 quality.title=compact?'고화질로 바꾸기':'저화질로 바꾸기'
}
qualityLabel()
function controls(){
 const idle=ready(),aiming=dropAt!==null,empty=idle&&!board.toys.length
 quality.disabled=refill.disabled=$('#back').disabled=bag.disabled=album.disabled=$('#help').disabled=!idle
 stick.setAttribute('aria-disabled',!aiming)
 timer.hidden=!aiming
 drop.disabled=!idle&&!aiming
 drop.dataset.state=empty?'empty':idle?'coin':aiming?'aim':'busy'
 drop.querySelector('span').textContent=empty?'채우기':idle?'동전 넣기':aiming?'뽑기':'작동 중'
 const cost=drop.querySelector('small')
 cost.hidden=!idle
 cost.textContent=empty?'무료':idle?money(board.m.cost):''
}
function event(f,b){
 if(f==='knock'){glass(b.rap,b.rapX);return}
 if(f==='lower'||f==='lift')cabinetSound(f)
 else if(f==='seek'||f==='close'||f==='carry'||f==='home')cabinetSound('quiet')
 else if(f==='done')cabinetSound(null)
 if(f==='win'){
  const w=b.wins.at(-1)
  w.milestone=collect(collection,w);g.bag.push(w);g.won++;account()
  g.boards[b.m.id]=b.serialize();saveNow()
  tone(920,.22,1470,.4)
 }else if(f==='done'){
  saveNow()
  if(b.wins.length)victory()
  else if(g.cash<500){if(g.bag.length)inventory();else end()}
  else jingle(false)
 }else if(f==='close'||f==='impact')clack()
 else if(f==='home')clack(true)
 else if(f==='loose')tone(438,.18,116,.34)
 controls()
}
function restock(){
 if(!ready()||!loading.hidden||dialog.open)return
 clearInput()
 board=cab.restock()
 acc=0;lastFrame=0
 toast('');controls();saveNow()
 tone(330,.17,494,.23)
}
refill.onclick=()=>{
 if(!ready()||!loading.hidden||dialog.open)return
 if(!board.toys.length)return restock()
 showDialog('인형 채우기','<p class="center">이 기계만 다시 채워요.<br>쌓아 둔 인형 탑은 사라져요.</p>'+
  '<button id="confirm-refill" class="primary">무료로 채우기</button><button id="cancel-refill">그대로 두기</button>')
 $('#confirm-refill').onclick=()=>{hide();restock()}
 $('#cancel-refill').onclick=hide
}
function descend(){
 if(dropAt===null)return
 dropAt=null
 clearInput()
 board.drop(0,g.seed)
}
function countdown(){
 const left=Math.ceil((dropAt-nowMs())/1000)
 if(left<=0)return descend()
 if(seconds.textContent!==String(left)){
  seconds.textContent=left
  timer.classList.toggle('urgent',left<=5)
 }
}
function act(){
 if(board?.phase!=='aim'||dialog.open||!loading.hidden)return
 if(dropAt!==null){
  // Ignore the second click of a double-click on the coin button.
  if(nowMs()>=dropAt-aimSeconds*1000+300)descend()
  return
 }
 if(!board.toys.length)return restock()
 if(g.cash<board.m.cost){
  if(g.bag.length)inventory()
  else if(g.cash<500)end()
  else toast('잔액이 부족해요')
  return
 }
 g.cash-=board.m.cost;g.plays++
 clearInput()
 dropAt=nowMs()+aimSeconds*1000
 saveNow();account();toast('');coin();countdown();controls()
}
drop.onclick=act
$('#angle').onclick=()=>{
 cab.view=1-cab.view;cab.pitch=cab.yaw=0
 $('#angle').setAttribute('aria-pressed',!!cab.view);$('#angle').ariaLabel=cab.view?'정면 보기':'위에서 보기';tone()
}
$('#zoom').onclick=()=>{cab.zoom=1-cab.zoom;$('#zoom').setAttribute('aria-pressed',!!cab.zoom);$('#zoom').ariaLabel=cab.zoom?'축소':'확대';tone()}

function busy(msg=''){
 clearInput()
 loading.querySelector('b').textContent=msg;loading.hidden=!msg
}
function error(err){
 console.error(err);busy()
 showDialog('준비하지 못했어요','<p class="center">네트워크와 WebGL 2 지원 여부를 확인해 주세요.<br>저장한 게임은 그대로 남아 있어요.</p><button class="primary" id="reload">새로고침</button>')
 $('#reload').onclick=()=>location.reload()
}
async function init(){
 const pic=artwork()
 await Promise.all([pic,loadCast(),document.fonts.load('24px Jua','뽑기대장 123')])
 screen=new Screen(game);hall=new Hall()
 if(compact)await screen.prepare(hall)
}
async function startGame(){
 if(!loading.hidden)return
 busy('뽑기방 준비 중');audio();tone(670,.26,1240);start.blur()
 try{
  if(!worldReady)worldReady=init()
  await worldReady
  g=canResume(save)?save:newGame(budget);g.collection=collection
  acc=0;spentTime=0;lastFrame=0
  hall.preview(g.seed,g.boards)
  playing=true;title.hidden=true;hud.hidden=false
  goHall()
  account();saveNow()
  if(android&&!compact&&!screen.started){
   await refreshView()
   screen.started=true
   if(restarting)return
  }
  busy()
  if(!canSave)toast('이 브라우저에서는 자동 저장이 지원되지 않아요.',3)
  else if(showRecovery){toast('이전 실행이 중단돼 저화질로 시작했어요',3);showRecovery=false}
  else if(credit){toast('이전 인형 판매금 '+money(credit)+'이 입금됐어요',4);credit=0}
  else if(!g.plays&&!toastTime)toast('기계를 눌러 입장하세요',2.45)
  if(g.cash<500){if(g.bag.length)inventory();else end()}
 }catch(err){error(err)}
}
start.onclick=startGame
function goHall(){
 cabinetSound(null)
 clearInput()
 disposeCabinet()
 quality.disabled=false
 if(board)hall.stock(board.m.id,board.toys.filter(t=>!t.out))
 board=null;cab=null;near=null;hall.path=null;dropAt=null
 stick.removeAttribute('aria-disabled')
 $('#help').disabled=false
 document.body.dataset.screen='hall'
 $('#back').ariaLabel='시작 화면';$('#back').disabled=bag.disabled=album.disabled=false
 toast('')
 hall.tick(g.pos,0,0,0,gameTime,()=>{})
 nearest()
}
function nearest(){
 if(hall.near!==near){
  near=hall.near
  enter.innerHTML=near.name+'<small>'+money(near.cost)+'</small>  ›'
  enter.ariaLabel=near.name+' 입장'
 }
}
let showRecovery=recovered,restarting=false
function disposeCabinet(){
 cab?.dispose()
 cab=null
 releaseToys()
}
function changeQuality(low){
 setQuality(low)
 qualityLabel()
 if(screen){
  screen.configure()
  hall.qualityChanged()
  slow=fast=lastFrame=0
 }
}
// A lost WebGL context cannot be used to build the lighter scene. Restart
// once in low quality, with the same saved game and idle cabinet.
function lostContext(){
 if(compact||restarting)return
 restarting=true
 setQuality(true)
 saveNow()
 try{
  if(playing&&canSave&&(!board||ready()))sessionStorage.setItem('ppopgi-return',String(board?.m.id??-1))
 }catch{}
 location.reload()
}
game.addEventListener('webglcontextlost',lostContext)
async function present(camera){
 const load=()=>board?loadToys(board.m):Promise.resolve()
 const build=()=>{
  if(!board)return
  cab=new Cabinet(board)
  if(camera)Object.assign(cab,camera)
  cab.tick(.016)
 }
 if(compact){
  await load()
  await new Promise(requestAnimationFrame)
  build()
  await screen.prepare(cab||hall)
 }else{
  await checkHighQuality(screen.r.getContext(),load,async()=>{
   build()
   await new Promise(requestAnimationFrame)
   await screen.prepare(cab||hall)
  },()=>screen.render(cab||hall))
 }
}
async function refreshView(){
 const camera=cab&&{yaw:cab.yaw,pitch:cab.pitch,view:cab.view,zoom:cab.zoom,arrive:cab.arrive}
 if(cab)disposeCabinet()
 try{
  await present(camera)
  toast('')
 }catch(err){
  if(restarting)return
  if(compact)throw err
  if(screen.r.getContext().isContextLost())return lostContext()
  console.warn('High quality unavailable',err)
  disposeCabinet()
  changeQuality(true)
  busy('저화질로 전환 중')
  await present(camera)
  toast('고화질을 불러오지 못해 저화질로 전환했어요',3)
 }
}
quality.onclick=async()=>{
 if(!loading.hidden||dialog.open||(board&&!ready()))return
 showRecovery=false
 tone()
 if(!playing){changeQuality(!compact);return}
 saveNow()
 busy('화질 전환 중')
 try{
  changeQuality(!compact)
  await refreshView()
  busy()
 }catch(err){goHall();error(err)}
}
async function enterCab(m){
 if(board||!playing||!loading.hidden||dialog.open)return
 if(m==='shop'){inventory();return}
 busy('인형 채우는 중')
 try{
  hall.path=null
  board=hall.takePreview(m.id)??new Board(m,g.seed,g.boards[m.id],event)
  board.emit=event
  saveNow()
  await refreshView()
  if(restarting)return
  document.body.dataset.screen='machine'
  $('#angle').setAttribute('aria-pressed',false);$('#zoom').setAttribute('aria-pressed',false)
  $('#angle').ariaLabel='위에서 보기';$('#zoom').ariaLabel='확대'
  $('#back').ariaLabel='뽑기방으로'
  controls();busy()
 }catch(err){goHall();error(err)}
}
enter.onclick=()=>{if(near){hall.path={...hall.list[near.id].dest,m:near};tone()}}
function goTitle(){
 saveNow();goHall();g=null;title.hidden=false;hud.hidden=true;playing=false;document.body.dataset.screen='title';picker();audio(false)
}
function back(){
 if(!playing||!loading.hidden)return
 if(board){if(ready()){saveNow();goHall()}}
 else goTitle()
}
$('#back').onclick=back
// Let native vertical scrolling work inside dialogs. The playfield uses pointer capture
// so a second finger can press Drop while the first finger is holding the stick.
const suppress=e=>{if(e.cancelable)e.preventDefault()}
for(const type of ['selectstart','dragstart','dblclick','gesturestart','gesturechange','gestureend']){
 document.addEventListener(type,suppress,{passive:false})
}
document.addEventListener('contextmenu',e=>{
 if(e.pointerType==='touch'||matchMedia('(pointer:coarse)').matches)suppress(e)
})
document.addEventListener('touchmove',e=>{
 if(!dialog.open||!dialog.contains(e.target)||e.touches.length>1)suppress(e)
},{passive:false})
let lastTap
document.addEventListener('click',e=>{
 if(e.pointerType!=='touch'&&!e.sourceCapabilities?.firesTouchEvents)return
 const button=e.target.closest('button')
 if(!button)return
 if(lastTap?.button===button&&e.timeStamp-lastTap.time<300&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<24){
  suppress(e);e.stopImmediatePropagation()
 }else lastTap={button,time:e.timeStamp,x:e.clientX,y:e.clientY}
},true)
function joystick(e){
 const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
 const d=Math.max(r.width*.35,Math.hypot(x,y));stickX=x/d;stickZ=y/d
 $('#knob').style.transform='translate('+stickX*r.width*.28+'px,'+stickZ*r.width*.28+'px)'
}
stick.onpointerdown=e=>{if(ptr!=null||(board&&dropAt===null))return;ptr=e.pointerId;stick.setPointerCapture(ptr);joystick(e)}
stick.onpointermove=e=>{if(e.pointerId===ptr)joystick(e)}
stick.onlostpointercapture=stick.onpointercancel=e=>{if(e.pointerId===ptr){ptr=null;stickX=stickZ=0;$('#knob').style.transform=''}}
game.onpointerdown=e=>{
 if(look||dialog.open||!playing)return
 game.setPointerCapture(e.pointerId)
 look={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false,yaw:cab?.yaw||0,tilt:cab?.pitch||0}
}
game.onpointermove=e=>{
 if(look?.id!==e.pointerId)return
 const dx=e.clientX-look.x,dy=e.clientY-look.y
 if(Math.hypot(dx,dy)>7)look.drag=true
 if(look.drag&&cab){
  cab.yaw=clamp(look.yaw-dx/innerWidth*1.65,-.89,.89)
  cab.pitch=clamp(look.tilt+dy/innerHeight*1.52,-.26,.68)
 }
 game.style.cursor=look.drag?'grabbing':cab?'grab':'pointer'
}
game.onpointerup=e=>{
 if(look?.id!==e.pointerId)return
 if(!look.drag&&!board)hall.tap(e)
 look=null;game.style.cursor=''
}
game.onpointercancel=()=>look=null
window.addEventListener('keydown',e=>{
 if(dialog.open||!loading.hidden||e.altKey||e.metaKey||e.ctrlKey)return
 const k=e.code
 if(k==='Escape')return back()
 if(k==='KeyG'&&!e.repeat){album.click();return}
 if(!playing){
  if(k==='Enter'&&document.activeElement===document.body)startGame()
  return
 }
 if(k==='Enter'&&document.activeElement?.matches('button:focus-visible')&&document.activeElement!==drop)return
 if(board&&k==='Enter')e.preventDefault()
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault()
 keys.add(k)
 if(e.repeat)return
 if(k==='KeyB')bag.click()
 if(board){
  if(k==='Space'||k==='Enter')act()
  if(k==='KeyC')$('#angle').click()
 }else if(['KeyE','Space','Enter'].includes(k))enter.click()
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',clearInput)
window.addEventListener('resize',()=>{screen?.resize();clearInput()})
document.addEventListener('visibilitychange',()=>{
 clearInput();lastFrame=0;if(playing)audio(!document.hidden)
})
window.addEventListener('pagehide',saveNow)
function axis(a,b){return Number(keys.has(a)||keys.has(b))}
function tick(dt){
 if(!loading.hidden)return
 gameTime+=dt
 if(toastTime>0&&(toastTime-=dt)<=0)toast('')
 let x=stickX+axis('KeyD','ArrowRight')-axis('KeyA','ArrowLeft')
 let z=stickZ+axis('KeyS','ArrowDown')-axis('KeyW','ArrowUp')
 let mag=Math.max(1,Math.hypot(x,z));x/=mag;z/=mag
 if(board){
  if(dropAt!==null)countdown()
  // Steering stops at the drop. The cabinet handles lift, travel and release.
  if(dropAt===null)x=z=0
  acc+=dt
  while(acc>=step){
   const cr=Math.cos(cab.yaw),sn=Math.sin(cab.yaw)
   board.update(step,x*cr+z*sn,z*cr-x*sn)
   acc-=step
  }
  cab.tick(dt)
  const f=board.phase
  const c=board.claw,speed=Math.hypot(c.vx,c.vz)
  const reel=f==='lower'||f==='lift'
  const moving=reel?1:Math.min(.86,speed*.51)
  servo(dialog.open?0:moving,reel?(f==='lower'?88:157):97+21*speed)
 }else{
  hall.tick(g.pos,x,z,dt,gameTime,enterCab);nearest()
  spentTime+=dt
  if(spentTime>4){spentTime=0;saveNow()}
 }
}
let slow=0,fast=0
function frame(t){
 requestAnimationFrame(frame)
 if(!playing||document.hidden||dialog.open||!loading.hidden||freeze){lastFrame=0;return}
 const d=lastFrame?(t-lastFrame)*.001:0;lastFrame=t
 tick(Math.min(.08,d));screen.render(cab||hall)
 if(d>.042)slow++;else slow=Math.max(0,slow-1)
 fast=d>0&&d<.021?fast+1:0
 if(slow>46&&screen.scale>.68){screen.scale=Math.max(.66,screen.scale-.15);screen.resize();slow=0}
 if(fast>360&&screen.scale<1){screen.scale=Math.min(1,screen.scale+.08);screen.resize();fast=0}
}
picker()
requestAnimationFrame(frame)
try{
 const id=sessionStorage.getItem('ppopgi-return')
 sessionStorage.removeItem('ppopgi-return')
 if(id!==null&&compact&&save){
  startGame().then(async()=>{
   if(machines[id])await enterCab(machines[id])
   toast('화면 연결이 끊겨 저화질로 다시 열었어요',3)
  })
 }
}catch{}
if(import.meta.env.DEV){
 window.__qaHook={
  freeze(v){freeze=v},step(sec){for(let i=0;i<Math.round(120*sec);i++)if(!dialog.open)tick(step);this.render()},
  render(dx=0,dy=0){const v=cab||hall,c=v.camera;c.setViewOffset(innerWidth,innerHeight,dx,dy,innerWidth,innerHeight);screen.render(v);c.clearViewOffset()},
  async open(id=-1,seed=37){
   freeze=true;save=newGame(budget,seed);await startGame()
   if(id!==-1)await enterCab(machines[id])
   toast('');this.step(.2)
  },
  get stats(){return {cash:g?.cash,won:g?.won,bag:g?.bag.length,phase:board?.phase,detail:{...screen?.stats,mem:screen?.r.info.memory},pos:g?.pos,c:board?.claw,now:g?.plays}},
  get b(){return board},get view(){return cab||hall}
 }
}
