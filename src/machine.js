import * as T from 'three'
import {group,box,rod,cyl,mesh,paint,steel as clean,lit,milky as cream,black as pitch,ring,panel,halo,light,canvas,print,images,V,PI,pointFrom,reduced} from './stage.js'
import {clamp,REST,W,D,goal,gateX,gateZ,smooth,lerp,rng,pads,hull,fingerPoint,headPoint} from './sim.js'
import {Plush,Bedding} from './toys.js'
import {Dents} from './dents.js'
import {Claw} from './claw.js'
import {pane,grime,mirror,aged} from './glass.js'
function booth(scene,m){
 const wear=m.rig.wear
 // The cabinet's own metal, paint and plastic carry as many years as its mechanism.
 const steel=aged(clean,wear),black=aged(pitch,wear),milky=aged(cream,wear)
 const mint=lit(m.color,2.28), lamp=lit('#fff8ec',3.6),painted=aged(paint(m.color,.31,.24),wear)
 const glass=paint('#8af4f8',.092,.3,{opacity:.2,transparent:true,depthWrite:false,side:T.DoubleSide,envMapIntensity:.79})
 const soft=canvas(512,512,(c,w,h)=>{
  let rand=rng(257)
  c.fillStyle=m.color;c.fillRect(0,0,w,h)
  for(let i=0;i<24000;i++){c.fillStyle=rand()>.5?'#16284c22':'#fffbe029';c.fillRect(rand()*w,rand()*h,2,4)}
  for(let j=0;j<6;j++)for(let i=0;i<6;i++){
   c.fillStyle='#ffffff73';c.beginPath();c.arc(i*w/6+34,j*h/6+28,10,0,PI*2);c.fill()
  }
  // Where prizes have been dragged and dropped for years the pile is flattened and grey, and lint collects.
  rand=rng(m.id*91+7)
  const tired=wear*(.6+.9*wear)
  for(let i=0;i<46;i++){
   const x=rand()*w,y=rand()*h,r=14+rand()*70,g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,'rgba(38,30,48,'+Math.min(.6,(.1+rand()*.3)*tired)+')');g.addColorStop(1,'rgba(38,30,48,0)');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  c.lineWidth=1
  // Spilt drink that dried brown, and the paler patch where someone scrubbed at it.
  for(let i=0;i<5;i++){
   const x=rand()*w,y=rand()*h,r=22+rand()*40
   c.fillStyle='rgba(92,62,40,'+Math.min(.5,.3*tired)+')';c.beginPath();c.ellipse(x,y,r,r*(.5+rand()*.4),rand()*3,0,6.3);c.fill()
   c.fillStyle='rgba(255,250,240,'+Math.min(.3,.16*tired)+')';c.beginPath();c.ellipse(x+r*.3,y,r*.7,r*.4,rand()*3,0,6.3);c.fill()
  }
  for(let i=0;i<420*tired;i++){
   const x=rand()*w,y=rand()*h,a=rand()*6.28,l=3+rand()*9
   c.strokeStyle='rgba(255,255,255,'+(.2+rand()*.35)+')';c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+Math.cos(a)*l,y+Math.sin(a)*l,x+Math.cos(a+1)*l*1.6,y+Math.sin(a+1)*l*1.6);c.stroke()
  }
 })
 const felt=paint('#d2c6e6',.98,0,{map:soft,envMapIntensity:.28})
 box(scene,felt,0,-.059,(gateZ-D)/2,W*2,.116,D+gateZ,.015)
 box(scene,felt,(gateX+W)/2,-.059,goal.z,W-gateX,.116,D-gateZ+.015,.016)
 // Acrylic prize chute and metal lip.
 const inner=paint(0x072133,.48,.28)
 box(scene,inner,goal.x,-.54,goal.z,1.29,.13,1.3)
 for(const [x,z,w,d] of [[gateX,goal.z,.038,1.225],[goal.x,gateZ,1.25,.038]]){
  box(scene,glass,x,m.wall/2,z,w,m.wall,d)
  box(scene,inner,x,-.25,z,w,.495,d)
  box(scene,steel,x,m.wall,z,w+.014,.054,d+.014,.016)
  box(scene,lamp,x,m.wall+.025,z,w,.014,d,.004)
  box(scene,mint,x,.012,z,w,.024,d,.005)
 }
 const exit=canvas(512,172,(c,w,h)=>{
  c.fillStyle='#13253d';c.beginPath();c.roundRect(0,0,w,h,32);c.fill()
  print(c,'▼  출구  ▼',256,91,95,'#ffde48')
 })
 panel(scene,lit(0xffffff,1.1,{map:exit,alphaTest:.5}),goal.x,m.wall-.131,gateZ+.07,.72,.218)
 // Opposite cabinets appear in the smoked glass behind the playfield.
 const reflection=new T.Texture(images.reflect);reflection.colorSpace=T.SRGBColorSpace;reflection.needsUpdate=true
 scene.background=new T.Color(0x09182c)
 const rear=mirror(scene,0,2.03,-D-.068,6.62,4.61,{seed:m.id*7+2,glow:m.color,dirt:.5+wear})
 const far=panel(scene,lit(0xffffff,.65,{map:reflection}),0,2,-4.51,24,11)
 // What the mirror sees through the front glass: the arcade behind the player. Only the mirror's own lens draws it.
 const hallway=panel(scene,lit(0xffffff,.3,{map:reflection}),0,3.2,15,36,16.5)
 hallway.rotation.y=PI;hallway.layers.set(1)
 const stripe=canvas(768,128,(c,w,h)=>{
  c.fillStyle=m.color;c.fillRect(0,0,w,h)
  c.fillStyle='#182a43';c.fillRect(0,10,w,h-20)
  for(let x=0;x<w;x+=48){c.beginPath();c.arc(x+22,65,7,0,2*PI);c.fillStyle=x%96?'#fff5c9':m.color;c.fill()}
 })
 panel(scene,lit(0xffffff,.92,{map:stripe}),0,3.665,-D+.012,4.26,.19)
 const beside=new T.Texture(images.reflect);beside.colorSpace=T.SRGBColorSpace;beside.repeat.set(.3,.86);beside.offset.set(.36,.02);beside.needsUpdate=true
 for(let s of [-1,1]){
  const side=panel(scene,lit(0xc3d7fa,.46,{map:beside}),s*(W+.054),2,0,D*2+.1,4.5)
  side.rotation.y=-s*PI/2
  box(scene,glass,s*(W+.01),1.94,0,.012,3.9,3.37)
  box(scene,steel,0,.006,D*s,4.44,.13,.09,.02)
  box(scene,mint,0,.078,D*s,4.36,.008,.038)
  for(let z of [-D,D]){
   box(scene,steel,s*W,2.01,z,.128,4.25,.123,.022)
   box(scene,milky,s*(W+.067),2.01,z,.082,4.25,.114,.012)
   box(scene,mint,s*W,2.01,z+.065,.093,4.22,.023,.011)
   box(scene,lamp,s*W,2.01,z+.078,.034,4.21,.012,.005)
   halo(scene,m.color,s*W,2,z+.093,.54,6.6,1.33)
   box(scene,black,s*W,.224,z+.04,.158,.31,.134,.028)
   cyl(scene,steel,s*W,.23,z+.107,.038,.032).rotation.x=PI/2
  }
  for(let z of [-.87,.78]){
   box(scene,lamp,(W-.028)*s,2.1,z,.021,4.25,.033,.005)
   let gleam=halo(scene,m.color,(W-.046)*s,2,z,.47,6.6,.57)
   gleam.rotation.y=-s*PI/2
  }
  box(scene,steel,s*W,.04,0,.074,.078,3.44)
  box(scene,mint,s*(W-.033),.09,0,.024,.012,3.44)
  box(scene,steel,s*2.05,4.22,0,.124,.109,3.58)
  box(scene,painted,s*2.36,1.895,1.67,.34,4.53,.142,.026)
  box(scene,lamp,s*2.46,1.895,1.752,.061,4.53,.032,.014)
  halo(scene,m.color,s*2.49,1.895,1.782,.61,6,1.23)
 }
 // Front pane. The player looks in through it: the arcade behind them is mirrored in it, faint straight on and
 // strong towards the edges, and the marks of hands, cloths and dust show wherever that light falls on them.
 const front=pane(scene,0,2.02,D+.014,W*2+.1,4.1,0,{seed:m.id*13+5,glow:m.color})
 front.renderOrder=40
 // Side panes carry the same wear, a little less of it: fewer people lean there.
 const maps=grime(m.id*29+3,3.37,3.9,512)
 for(const s of [-1,1]){const side=pane(scene,s*(W+.002),1.94,0,3.37,3.9,-s*PI/2,{maps,dirt:.55,mirror:.7,open:1,glow:m.color});side.renderOrder=39}
 // The chute guard is acrylic: softer than glass, so every prize that slid over it left a mark.
 pane(scene,gateX+.022,m.wall/2,goal.z,1.225,m.wall,PI/2,{maps,dirt:1.5,mirror:.8,open:.6,glow:m.color}).renderOrder=38
 pane(scene,goal.x,m.wall/2,gateZ-.022,1.25,m.wall,0,{maps,dirt:1.5,mirror:.8,open:.6,glow:m.color}).renderOrder=38
 // The notice every operator sticks on the guard, a little crooked, its corner lifting and its red gone pale with age.
 const notice=canvas(256,128,(c,w,h)=>{
  const fade=Math.min(1,wear*1.1)
  c.fillStyle=`rgb(${Math.round(226-30*fade)},${Math.round(52+70*fade)},${Math.round(60+64*fade)})`;c.beginPath();c.roundRect(4,4,w-8,h-8,14);c.fill()
  c.strokeStyle='#fff7ea';c.lineWidth=5;c.beginPath();c.roundRect(12,12,w-24,h-24,9);c.stroke()
  print(c,'손 넣지 마세요',w/2,h/2+3,34,'#fff7ea')
  c.globalCompositeOperation='destination-out';c.fillStyle='rgba(0,0,0,1)';c.beginPath();c.moveTo(w,h);c.lineTo(w-34-30*fade,h);c.lineTo(w,h-26-22*fade);c.fill()
  const r=rng(m.id*17+3);c.fillStyle='rgba(0,0,0,'+.35*fade+')';for(let i=0;i<60;i++)c.fillRect(r()*w,r()*h,2+r()*9,1)
 })
 const label=panel(scene,lit(0xffffff,.8,{map:notice,transparent:true,depthWrite:false}),gateX-.14,m.wall-.31,gateZ+.072,.2,.1)
 label.rotation.z=.06;label.renderOrder=37
 box(scene,black,0,-.315,D+.01,4.86,.54,.18,.037)
 box(scene,painted,0,-.162,D+.11,4.81,.132,.026,.012)
 // Cut away only the corner between the lens and the playfield when looking through the side glass.
 const sides=scene.children.filter(o=>Math.abs(o.position.x)>W-.095&&o.position.y>.16&&o.position.z>-.94&&o.position.y<4.2)
 return {rear,far,sides,front}
}
export class Cabinet{
 constructor(b){
  const sc=this.scene=new T.Scene()
  this.camera=new T.PerspectiveCamera(40,1,.046,45)
  light(sc);this.board=b
  this.booth=booth(sc,b.m);this.claw=new Claw(sc,b.m.scale,b.m)
  this.items=new Map();this.bedding=new Bedding();this.dents=new Dents();this.yaw=0;this.pitch=0;this.view=0;this.close=0;this.zoom=0;this.arrive=1;this.debug=false
  const mark=this.mark=group(sc)
  const laser=lit(0x24ffed,3,{transparent:true,opacity:.95,depthTest:false,depthWrite:false})
  ring(mark,laser,0,0,0,.119,.012).rotation.x=-PI/2
  for(let s of [-1,1]){
   box(mark,laser,s*.141,0,0,.082,.013,.013)
   box(mark,laser,0,0,s*.141,.013,.013,.082)
  }
  mark.children.forEach(x=>x.renderOrder=30)
  const outline=ring(mark,lit(0x081836,1,{transparent:true,opacity:.8,depthTest:false,depthWrite:false}),0,0,0,.119,.024)
  outline.rotation.x=-PI/2;outline.renderOrder=29
  this.beam=cyl(sc,lit(0x39ffc7,2.6,{transparent:true,opacity:.37,depthWrite:false}),0,0,0,.003,1)
 }
 aimAt(e){
  const b=this.board
  if(b.phase!=='aim'&&b.phase!=='carry')return
  const ray=pointFrom(e,this.camera)
  const hit=ray.intersectObjects([...this.items.values()].filter(p=>!p.b.out&&p.b!==b.held).map(p=>p.body),false)[0]
  if(hit){
   const p=hit.object.userData.toy;b.aim(p.x,p.z)
  }else{
   const v=ray.ray.intersectPlane(new T.Plane(new V(0,1,0),0),new V())
   if(v)b.aim(v.x,v.z)
  }
 }
 tick(dt){
  const b=this.board,c=b.claw,m=b.m,cam=this.camera
  const ratio=cam.aspect=innerWidth/innerHeight,port=ratio<.89
  this.claw.move(c)
  for(let [t,p] of this.items)if(!b.toys.includes(t)){p.dispose();this.items.delete(t)}
  for(let t of b.toys){
   if(!this.items.has(t))this.items.set(t,new Plush(this.scene,m,t,this.items.size))
   this.items.get(t).tick(b,this.claw.tips,dt)
  }
  this.bedding.update(b,this.items,dt)
  this.dents.update(b,this.items,dt)
  // The plumb line hangs from the trolley, not from the swinging head: it shows where the claw comes down.
  const aim={x:c.cx,z:c.cz},p=b.pick(aim,1.02)
  const top=Math.min(c.y-.12,p?this.items.get(p).group.position.y+p.b*Math.sqrt(Math.max(0,1-((p.x-aim.x)**2+(p.z-aim.z)**2)/p.r**2))+.026:.055)
  this.mark.position.set(aim.x,top,aim.z)
  this.mark.visible=this.beam.visible=b.phase==='aim'||b.phase==='seek'
  this.beam.scale.y=Math.max(.005,c.y+.51*m.scale-top)
  this.beam.position.set(aim.x,top+this.beam.scale.y/2,aim.z)
  if(this.debug)this.probe(c,m);else if(this.pins)this.pins.visible=false
  this.claw.rail.visible=this.claw.cart.visible=this.claw.cable.visible=!this.view
  const auto=!reduced&&!this.view&&(['close','strike'].includes(b.phase)||b.phase==='lift'&&b.held||b.phase==='lower'&&b.t>.48)
  this.close=lerp(this.close,auto?1:0,1-Math.exp(-dt*(auto?4.4:4.9)))
  const q=this.close,over=this.view===1
  const dist=over?6.85:port?6.24:5.45
  let yaw=this.yaw,pitch=over?1.225:clamp((port?.68:.355)+this.pitch,.06,1.02)
  // Walking up to the glass: the camera starts a step back from the pane and settles in.
  this.arrive=Math.max(0,this.arrive-dt/(port?.6:.8))
  const back=reduced?0:smooth(this.arrive)
  const hx=(c.x+c.cx)/2,hz=(c.z+c.cz)/2
  // The frame follows a head that is wound up above its rest height, so the coil stays in view while it carries.
  const raised=Math.max(0,c.y-REST)
  let focusX=hx*q*.84,focusY=lerp((over?.72:port?.98:1.12)+raised*1.67,c.y+.13,q),focusZ=hz*.83*q
  // Prizes standing between the lens and the grip would hide it. Like a player at the glass, the camera leans
  // to the side with the clearest line and rises just enough to look over what is still in the way.
  const g=b.held||b.hit||p,gy=g?g.y:c.y-.25*m.scale
  const blocked=turn=>{
   const sx=Math.sin(turn),sz=Math.cos(turn)
   let most=0
   for(const t of b.toys){
    if(t===g||t.out)continue
    const ex=t.x-c.x,ez=t.z-c.z,along=ex*sx+ez*sz,side=Math.abs(ex*sz-ez*sx)
    if(along<.15||side>t.r+.2*m.scale)continue
    most=Math.max(most,Math.atan2(t.y+t.b*.8-gy,Math.max(.1,along-.4*t.r))*(1-side/(t.r+.2*m.scale))**.5)
   }
   return most
  }
  if(auto&&!this.leaning){
   this.leaning=true;this.lean=0
   let least=blocked(yaw)-.12
   for(const turn of [-.35,.35,-.7,.7]){const v=blocked(yaw+turn)+Math.abs(turn)*.1;if(v<least){least=v;this.lean=turn}}
  }else if(!auto)this.leaning=false
  this.leant=lerp(this.leant||0,auto?this.lean:0,1-Math.exp(-dt*3.2))
  yaw+=this.leant
  const need=!over&&q>.02?blocked(yaw):0
  this.peek=lerp(this.peek||0,need,1-Math.exp(-dt*3))
  pitch=lerp(pitch,Math.max(pitch,Math.min(1.12,this.peek+.05)),q)
  const range=dist*(1-q*(port?.326:.205))*(1+(port?.14:.3)*back)*(1+raised*.33*(1-q))
  const h=Math.cos(pitch)*range
  cam.position.set(focusX+Math.sin(yaw)*h,focusY+Math.sin(pitch)*range,focusZ+Math.cos(yaw)*h)
  cam.lookAt(focusX,focusY,focusZ)
  cam.fov=(over?Math.max(38,2*Math.atan(2.63/ratio/dist)*180/PI):port?2*Math.atan(lerp(2.6,2.79,q)/ratio/dist)*180/PI:Math.max(42,2*Math.atan(2.92/ratio/dist)*180/PI))*(1-q*.26)*(1-this.zoom*.235)
  cam.updateProjectionMatrix()
  const pane=this.booth.front
  pane.visible=!over;pane.material.uniforms.fade.value=Math.min(1,lerp(1,.45,q)+.5*back)
  for(const o of this.booth.sides){
    const side=Math.sign(o.position.x)
    o.visible=!(cam.position.x*side>W-.055&&yaw*side>.203)
  }
 }
 // Draws the back mirror's picture before the frame itself. The mirror cannot show itself, what lies behind it,
 // the aiming marks or the outside of the front glass.
 reflect(renderer){
  const b=this.booth,hide=[b.rear,b.far,b.front,this.mark,this.beam,...(this.pins?[this.pins]:[])]
  const was=hide.map(o=>o.visible),sides=b.sides.map(o=>o.visible),saved=renderer.shadowMap.autoUpdate
  for(const o of hide)o.visible=false
  for(const o of b.sides)o.visible=true
  renderer.shadowMap.autoUpdate=false
  b.rear.userData.render(renderer,this.scene,this.camera)
  renderer.shadowMap.autoUpdate=saved
  hide.forEach((o,i)=>o.visible=was[i]);b.sides.forEach((o,i)=>o.visible=sides[i])
 }
 // QA overlay: the solver's own contact spheres drawn over the rendered claw.
 probe(c,m){
  if(!this.pins){
   this.pins=group(this.scene)
   const skin=lit(0x35ff7a,1.6,{wireframe:true,depthTest:false,transparent:true,opacity:.8})
   const n=pads.length*3+hull.length,round=new T.SphereGeometry(1,10,8)
   for(let i=0;i<n;i++)mesh(this.pins,round,skin).renderOrder=50
  }
  this.pins.visible=true
  const o={},P=pads.length
  this.pins.children.forEach((pin,n)=>{
   const i=n<P*3?Math.floor(n/P):3,pad=i<3?pads[n%P]:hull[n-P*3]
   if(i<3)fingerPoint(c,m,i,pad[0],pad[1],o);else headPoint(c,m,pad[0],pad[1],pad[2],o)
   pin.position.set(o.x,o.y,o.z);pin.scale.setScalar((i<3?pad[2]:pad[3])*m.scale)
  })
 }
 dispose(){
  for(const p of this.items.values())p.dispose()
  const maps=new Set(),mats=new Set()
  this.scene.traverse(o=>{if(o.shadow?.dispose)o.shadow.dispose();if(o.material){mats.add(o.material);if(o.material.map)maps.add(o.material.map);const u=o.material.uniforms;if(u?.grime){u.grime.value.dispose();u.scratch.value.dispose()}}if(o.geometry?.isTubeGeometry||o.geometry?.type==='TubeGeometry')o.geometry.dispose()})
  for(const mat of mats)if(![clean,cream,pitch].includes(mat))mat.dispose()
  this.booth.rear.userData.target.dispose()
  for(const map of maps)if(map.image===images.reflect||map.image?.height!==256)map.dispose()
 }
}
