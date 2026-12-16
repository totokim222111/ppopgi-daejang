import * as T from 'three'
import {android} from './quality.js'
import {machines,clamp,rng,lerp,smooth,Board,W,REST} from './sim.js'
import {PI,tau,group,paint,lit,place,box,ball,rod,cyl,ring,wire,panel,halo,light,shadow,canvas,print,images,milky,steel,black,V,pointFrom,reduced,lite,compact} from './stage.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Static cabinet fittings share a draw call per material.
function batch(root){
 root.updateMatrixWorld(true)
 const bins=new Map(),inverse=root.matrixWorld.clone().invert()
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent||o.userData.movable)return
  if(!bins.has(o.material))bins.set(o.material,[])
  bins.get(o.material).push(o)
 })
 for(let [mat,list] of bins){
  if(list.length<2)continue
  const parts=list.map(o=>{
   const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
   geo.applyMatrix4(inverse.clone().multiply(o.matrixWorld))
   o.removeFromParent()
   return geo
  })
  let m=new T.Mesh(mergeGeometries(parts),mat)
  m.castShadow=m.receiveShadow=!mat.isMeshBasicMaterial;root.add(m)
  for(let a of parts)a.dispose()
 }
}
import {person,roster} from './cast.js'
import {catalog} from './catalog.js'
// Push a circle out of an oriented box: a cabinet with its control deck, or a counter.
function clearOf(pos,r,o){
 const cs=Math.cos(o.yaw),sn=Math.sin(o.yaw),dx=pos.x-o.x,dz=pos.z-o.z
 const lx=dx*cs-dz*sn,lz=dx*sn+dz*cs,px=o.w+r-Math.abs(lx),pz=o.d+r-Math.abs(lz)
 if(px<=0||pz<=0)return
 const ox=px<pz?Math.sign(lx||1)*px:0,oz=px<pz?0:Math.sign(lz||1)*pz
 pos.x+=ox*cs+oz*sn;pos.z+=oz*cs-ox*sn
}
// A customer: walks to a free cabinet or counter, plays or watches for a while, then moves on.
class Guest{
 constructor(scene,look,at){
  this.body=person(scene,look);this.pos={x:at.x,z:at.z};this.spot=null;this.next=null
  this.stay=look.seed;this.pace=look.pace;this.stuck=0;this.best=9;this.alpha=1;this.react=3;this.cheer=0;this.slump=0
  this.body.p.position.set(at.x,0,at.z)
 }
 choose(hall,pos,rand){
  const taken=new Set(hall.guests.flatMap(g=>g===this?[]:[g.spot,g.next]))
  const open=hall.spots.filter(s=>s!==this.spot&&s!==this.next&&!taken.has(s)&&!hall.wanted(s,pos)&&Math.hypot(pos.x-s.x,pos.z-s.z)>1.1)
  if(open.length){this.next=open[Math.floor(rand()*open.length)];this.spot=null;this.stuck=0;this.best=9}
 }
 tick(hall,pos,dt,time,rand){
  const b=this.body,me=this.pos,sx=me.x,sz=me.z
  let waiting=0
  if(this.next){
   const ex=this.next.x-me.x,ez=this.next.z-me.z,d=Math.hypot(ex,ez)
   if(hall.wanted(this.next,pos))this.choose(hall,pos,rand)
   else if(d<.1){this.spot=this.next;this.next=null;this.stay=6+rand()*9;this.react=2+rand()*3}
   else{
    const bx=ex/d,bz=ez/d
    let vx=bx,vz=bz
    // Step around whoever is in the way.
    for(const o of hall.others(this,pos)){
     const ox=me.x-o.x,oz=me.z-o.z,od=Math.hypot(ox,oz)
     if(od<1.25&&od>1e-3&&ox*bx+oz*bz<.2){
      const k=(1.25-od)*1.6,side=ox*bz-oz*bx>=0?1:-1
      vx+=(ox/od*.5+bz*side*.9)*k;vz+=(oz/od*.5-bx*side*.9)*k
     }
    }
    const l=Math.hypot(vx,vz)||1,v=this.pace*Math.min(1,d/.5+.25)
    const turn=b.face(Math.atan2(vx,vz),dt,6)
    const advance=Math.min(d,v*dt)*Math.max(0,Math.cos(turn))
    me.x+=vx/l*advance;me.z+=vz/l*advance
    this.stuck+=dt
    if(d<this.best-.05){this.best=d;this.stuck=0}
    if(this.stuck>2.2)this.choose(hall,pos,rand)
   }
  }else{
   this.stay-=dt
   // At the entrance both guests glance down the aisle before their first turn.
   if(this.spot&&time>1.45)waiting=Math.abs(b.face(this.spot.yaw,dt,5))<.3&&this.spot.m?1:0
   if(this.stay<0||!this.spot||hall.wanted(this.spot,pos))this.choose(hall,pos,rand)
   // A round ends: a cheer now and then, more often a small slump.
   if(waiting){this.react-=dt;if(this.react<0){this.react=5+rand()*5;if(rand()<.3)this.cheer=1.1;else this.slump=1.3}}
  }
  this.cheer=Math.max(0,this.cheer-dt);this.slump=Math.max(0,this.slump-dt)
  b.st.cheer+=((this.cheer>0?1:0)-b.st.cheer)*Math.min(1,dt*7);b.st.slump+=((this.slump>0?1:0)-b.st.slump)*Math.min(1,dt*4)
  // Customers keep to the cabinet side of the room, clear of the lens.
  hall.keep(me,.3);me.z=Math.min(me.z,.95)
  for(const o of hall.others(this,pos)){
   const ox=me.x-o.x,oz=me.z-o.z,od=Math.hypot(ox,oz)||1e-3
   if(od<.64){const k=(.64-od)*(o===pos?1:.5);me.x+=ox/od*k;me.z+=oz/od*k}
  }
  b.p.position.set(me.x,0,me.z);b.pose(dt,time,dt>0?Math.hypot(me.x-sx,me.z-sz)/dt:0,waiting)
 }
}
// The window is the play field at a fixed scale: SHOW hall units per board unit above the deck at FLOOR.
const SHOW=.312,FLOOR=1.228,KINDS=Object.keys(catalog),COLS=6
function cabinet(root,m,rand){
 const boxCol=paint(m.color,.25,.23),led=lit(m.color,2.15)
 const white=lit(0xfff3ef,2.2),button=paint('#ee2947',.19)
 const g=group(root)
 box(g,milky,0,.65,0,1.55,1.15,1.18,.075)
 box(g,boxCol,0,.25,0,1.568,.32,1.188,.041)
 box(g,led,0,.36,.597,1.5,.024,.016)
 box(g,milky,0,2.89,0,1.56,.43,1.2,.09)
 box(g,boxCol,0,2.886,.586,1.496,.39,.063,.03)
 box(g,black,0,1.955,-.564,1.49,1.53,.033)
 const tex=canvas(768,224,(c,w,h)=>{
  c.fillStyle='#fff8dd';c.fillRect(0,0,w,h)
  c.fillStyle=m.color;c.beginPath();c.moveTo(0,0);c.lineTo(300,0);c.lineTo(213,224);c.lineTo(0,224);c.fill()
  c.drawImage(images[m.pool[0]],9,4,236,236)
  print(c,m.name,492,79,85,'#151d35')
  c.fillStyle='#1a1e36';c.beginPath();c.roundRect(302,134,386,70,42);c.fill()
  print(c,'1회   '+m.cost.toLocaleString()+'원',495,173,49,'#ffdf57')
 })
 panel(g,lit(0xffffff,.96,{map:tex}),0,2.89,.621,1.4,.337)
 for(let f of [-1,1]){
  for(let z of [-.54,.54]){
   box(g,milky,f*.723,1.93,z,.088,1.55,.088,.024)
   box(g,led,f*.724,1.93,z+.044,.048,1.5,.018)
   cyl(g,black,f*.61,.078,z*.8,.075,.08).rotation.z=PI*.5
  }
  box(g,boxCol,.744*f,2.73,0,.02,.12,1.11)
  box(g,white,.666*f,1.94,-.515,.034,1.49,.026)
  halo(g,m.color,f*.718,1.97,.616,.32,2.16,.64)
 }
 box(g,led,0,2.669,.57,1.44,.023,.025)
 box(g,milky,0,1.16,.633,1.55,.202,.46,.06)
 box(g,led,0,1.14,.862,1.45,.04,.02,.009)
 box(g,steel,-.344,.714,.607,.682,.56,.059,.029)
 box(g,black,-.344,.714,.639,.58,.459,.036,.016)
 box(g,boxCol,-.344,.845,.663,.545,.119,.024,.01)
 box(g,steel,.429,.737,.61,.406,.492,.045,.022)
 box(g,black,.429,.819,.637,.302,.161,.032,.014)
 box(g,led,.429,.814,.656,.22,.018,.019)
 cyl(g,black,.417,.632,.645,.054,.042).rotation.x=PI/2
 cyl(g,black,-.39,1.266,.69,.09,.041)
 cyl(g,steel,-.39,1.347,.69,.022,.173)
 ball(g,button,-.39,1.453,.69,.084,.084,.084)
 cyl(g,black,.377,1.273,.69,.117,.043);cyl(g,button,.377,1.305,.69,.096,.034)
 // Miniature working head and a dense display of matching prize art.
 const rest=FLOOR+REST*SHOW
 cyl(g,black,.025,rest+.5,0,.014,.2)
 cyl(g,steel,.025,rest+.32,0,.082*m.scale**.5,.177)
 for(let i=0;i<3;i++){
  let arm=group(g,.025,rest+.24,0);arm.rotation.y=i*2.094;arm.scale.setScalar(m.scale**.5)
  wire(arm,steel,[[.048,0,0],[.174,-.136,0],[.144,-.25,0]],.017,10)
 }
 let back=canvas(640,640,(c,w,h)=>{
  let grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#192e53');grad.addColorStop(1,m.color)
  c.fillStyle=grad;c.fillRect(0,0,w,h)
  c.globalAlpha=.44;c.drawImage(images.reflect,-120,0,1120,606);c.globalAlpha=1
 })
 panel(g,lit(0xffffff,.78,{map:back}),0,1.96,-.53,1.441,1.48)
 // Prize chute at the front left, behind its clear guard, where the board has it.
 const guard=lit(0xdffaff,1,{transparent:true,opacity:.24,depthWrite:false}),lip=m.wall*SHOW
 box(g,black,-.485,FLOOR+.004,.335,.39,.008,.384)
 box(g,guard,-.485,FLOOR+lip/2,.143,.39,lip,.012);box(g,guard,-.29,FLOOR+lip/2,.335,.012,lip,.384)
 let glass=canvas(256,512,c=>{
  const g=c.createLinearGradient(0,0,256,120)
  for(let [s,a] of [[0,.06],[.36,.04],[.37,.15],[.48,.12],[.5,.04],[.76,.03],[.9,.12],[1,.03]])g.addColorStop(s,'rgba(195,243,255,'+a+')')
  c.fillStyle=g;c.fillRect(0,0,256,512)
 })
 panel(g,lit(0xffffff,1,{map:glass,transparent:true,depthWrite:false}),0,1.97,.535,1.382,1.51)
 for(let f of [-1,1])panel(g,lit(m.color,.6,{transparent:true,opacity:.18,side:T.DoubleSide}),f*.726,1.97,0,1,1.46).rotation.y=PI/2
 shadow(root,0,.009,.14,2.4,2.26)
 halo(root,m.color,0,.011,.72,2.63,2.52,.56).rotation.x=-PI/2
 batch(g)
 return g
}

export class Hall{
 constructor(){
  this.camera=new T.PerspectiveCamera(54,1,.04,70)
  this.shop=[];this.blocks=[]
  const sc=this.scene=new T.Scene(),g=group(sc),rand=rng(381)
  this.key=light(sc,true);sc.background=new T.Color(0x162338);sc.fog=new T.FogExp2(0x162338,.035)
  const tiles=canvas(1024,1024,(c,w,h)=>{
   c.fillStyle='#18263e';c.fillRect(0,0,w,h)
   for(let y=0;y<8;y++)for(let x=0;x<8;x++){
    c.fillStyle=(x+y)%2?'#486280':'#405675';c.fillRect(x*128+1,y*128+1,126,126)
    for(let i=0;i<130;i++){
     c.fillStyle=rand()>.48?'#ffffff13':'#13142627';c.fillRect(x*128+rand()*128,y*128+rand()*128,rand()*4,rand()*4)
    }
   }
  })
  tiles.wrapS=tiles.wrapT=T.RepeatWrapping;tiles.repeat.set(2,2)
  const floor=panel(g,paint('#d6e7ff',.25,.22,{map:tiles}),0,0,.22,15,15);floor.rotation.x=-PI/2
  this.floor=floor
  this.mirror=new T.PerspectiveCamera();this.projection=new T.Matrix4()
  this.target=new T.WebGLRenderTarget(lite?512:768,lite?320:480,{type:T.UnsignedByteType})
  this.forward=new V()
  this.floor.material.customProgramCacheKey=()=>compact?'plain-tile':'polished-tile'
  this.floor.material.onBeforeCompile=shader=>{
   if(compact)return
   shader.uniforms.mirrorTex={value:this.target.texture}
   shader.uniforms.floorVP={value:this.projection}
   shader.vertexShader='uniform mat4 floorVP; varying vec4 vMirror;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vMirror=floorVP*modelMatrix*vec4(transformed,1.);')
   shader.fragmentShader='uniform sampler2D mirrorTex; varying vec4 vMirror;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 at=vMirror.xy/vMirror.w*.5+.5;
    vec3 refl=vec3(0.);
    vec2 radius=vec2(.005,.012);
    for(int i=0;i<9;i++){
     float a=float(i)*2.4;
     refl+=texture2D(mirrorTex,at+vec2(cos(a),sin(a))*sqrt(float(i))*radius).rgb;
    }
    float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
    outgoingLight=outgoingLight*.67+refl/9.*(.12+.25*grazing);
    #include <opaque_fragment>
   `)
  }
  const wall=paint('#183256'),rim=lit('#28e6fc',2),warm=lit('#ffe086',2.6),pink=lit('#fc3675',2)
  box(g,wall,0,2.42,-3.82,15,5,.1)
  box(g,wall,0,5,0,15,.12,15)
  for(let s of [-1,1]){
   box(g,wall,5.16*s,2.4,0,.13,5,13)
   box(g,pink,s*5,3.565,0,.08,.055,14)
   box(g,rim,s*5,3.388,0,.08,.034,14)
   box(g,rim,s*5,.29,0,.08,.065,14)
   for(let i=0;i<9;i++){
    box(g,wall,s*4.965,2.17,i-3,.09,3.64,.21)
    box(g,i%2?rim:pink,s*4.89,1.8,i-3,.04,2.64,.036)
   }
   for(let i=0;i<6;i++){
    const x=s*(1.47+.51*i)
    box(g,rand()<.5?rim:pink,x,3.76,-3.73,.24,.041,.05).rotation.z=.39*s
    box(g,rand()<.5?rim:pink,x,3.62,-3.73,.24,.041,.05).rotation.z=-.39*s
   }
  }
  for(let i=0;i<5;i++)box(g,i%2?rim:pink,0,4.89,i*1.72-3,9,.048,.082)
  // Pools of light on the tiles under the neon bars.
  for(const z of [-.42,1.3])halo(g,0xffe9c4,0,.012,z,7.4,2.3,.07).rotation.x=-PI/2
  for(let y of [3.22,4.51]){
   box(g,pink,0,y,-3.71,10.3,.049,.11)
   for(let i=-18;i<=18;i++)ball(g,warm,i*.28,y+.116,-3.61,.04,.04,.037)
   halo(g,0xe23984,0,y,-3.5,14,.66,.55)
  }
  panel(g,lit(0xffffff,1.1,{map:canvas(1024,512,c=>c.drawImage(images.mark,0,0,1024,512)),alphaTest:.29}),0,3.89,-3.43,2.74,1.37)
  const border=canvas(512,128,c=>{
   c.fillStyle='#ffe1a2';c.fillRect(0,0,512,128);print(c,'인형 교환소',256,71,79,'#3a1840')
  })
  for(let s of [-1,1]){
   let booth=group(g,s*4.72,0,1.45);booth.rotation.y=-s*PI/2
   box(booth,paint('#ff9c50'),0,1.39,0,1.81,2.78,.56,.12)
   const zone=place(sc,new T.Mesh(new T.BoxGeometry(.62,2.82,1.82),new T.MeshBasicMaterial({visible:false})),s*4.72,1.39,1.45)
   this.shop.push({zone,x:s*3.5,z:1.45,yaw:s*PI/2})
   this.blocks.push({x:s*4.72,z:1.45,yaw:0,w:.4,d:.95})
   box(booth,black,0,1.49,.29,1.61,1.45,.05)
   for(let i=-2;i<=2;i++)box(booth,milky,i*.295,1.52,.35,.217,1.15,.071)
   panel(booth,lit('white',1,{map:border}),0,2.45,.29,1.6,.4)
  }
  batch(g)
  this.list=[];this.spots=[]
  // Four full-size cabinets stand shoulder to shoulder along the back wall. The two 500 won machines are
  // a size smaller and turn in from the corners, so every cabinet keeps its own standing room.
  const locations=[[4,-1.5,-.8],[-.825,-2.64,0],[.825,-2.64,0],[-4,-1.5,.8],[2.475,-2.64,0],[-2.475,-2.64,0]]
  for(let m of machines){
   const [x,z,angle]=locations[m.id],r=group(sc,x,0,z),size=m.mini?.82:1,fx=Math.sin(angle),fz=Math.cos(angle)
   r.rotation.y=angle;r.scale.setScalar(size)
   const geo=cabinet(r,m,rand)
   let zone=place(r,new T.Mesh(new T.BoxGeometry(1.58,3.1,1.64),new T.MeshBasicMaterial({visible:false})),0,1.55,.12)
   let dest=new V(x+fx*1.34*size,0,z+fz*1.34*size)
   const marker=group(r,0,2.89,.644)
   const pointer=place(marker,new T.Mesh(new T.ConeGeometry(.118,.142,3),warm),0,-.3,.035)
   pointer.rotation.z=PI
   this.blocks.push({x:x+fx*.14*size,z:z+fz*.14*size,yaw:angle,w:.8*size,d:.74*size})
   const spot={x:dest.x,z:dest.z,yaw:angle+PI,m}
   this.spots.push(spot)
   this.list.push({geo,zone,m,dest,marker,pointer,yaw:angle+PI})
  }
  // Places to watch from between two cabinets, and the queue side of each counter.
  for(const x of [-1.65,0,1.65])this.spots.push({x,z:-.78,yaw:PI})
  for(const s of [-1,1])this.spots.push({x:s*3.4,z:.75,yaw:s*PI/2})
  this.actor=person(sc,{id:roster[0]})
  const looks=[{id:roster[1],seed:1.7,pace:1.95},{id:roster[2],seed:3.2,pace:1.8}]
  this.guests=looks.map((look,i)=>{
   const spot=this.spots[i?8:6]
   const guest=new Guest(sc,look,spot)
   guest.spot=spot;guest.body.p.rotation.y=i?-.39:.45
   return guest
  })
  this.walk=rng(977)
  const tile=android?128:256
  this.art=canvas(COLS*tile,COLS*tile,c=>{
   c.scale(tile/256,tile/256)
   KINDS.forEach((k,i)=>c.drawImage(images[k],i%COLS*256+6,Math.floor(i/COLS)*256+6,244,244))
  })
  this.mystery=canvas(256,256,c=>{
   c.fillStyle='#fff';c.fillRect(0,0,256,256)
   c.fillStyle='rgba(20,24,52,.2)';c.fillRect(0,0,256,14);c.fillRect(0,0,14,256)
   print(c,'?',128,136,170,'rgba(20,24,52,.82)')
  })
  this.pending=[]
  this.path=null;this.near=null;this.frame=0;this.slow=0
 }
 // Start showing a game: each window is stocked from its saved board, or from the same seeded fill the
 // board will make, one cabinet a frame.
 preview(seed,saved){this.seed=seed;this.saved=saved;this.previewBoards=new Map();this.pending=machines.map(m=>m.id)}
 // The window shows the cabinet's real pile: every prize stands where the board has it, so the layout
 // picked from the aisle is the one found behind the glass.
 // Reuse the exact simulation already settled for the window on Android.
 takePreview(id){
  const board=this.previewBoards.get(id)
  this.previewBoards.delete(id)
  return board
 }
 stock(id,toys){
  const a=this.list[id],m=a.m
  if(a.pile){a.pile.dispose?.();a.pile.geometry.dispose();a.pile.removeFromParent()}
  if(m.box){
   const mesh=new T.InstancedMesh(new T.BoxGeometry(1,1,1),a.wrap||=paint(m.color,.5,0,{map:this.mystery}),toys.length),o=new T.Object3D()
   toys.forEach((t,i)=>{
    o.position.set(t.x*SHOW,FLOOR+t.y*SHOW,t.z*SHOW);o.rotation.set(t.rx,t.ry,t.rz,'YXZ');o.scale.setScalar(t.r*2*SHOW)
    o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
   })
   a.pile=mesh
  }else{
   // Flat prize art leaning back toward the aisle, rolled the way the plush lies.
   const n=toys.length,pos=new Float32Array(n*12),uv=new Float32Array(n*8),index=[],tilt=.3,cy=Math.cos(tilt),cz=-Math.sin(tilt)
   toys.forEach((t,i)=>{
    const h=Math.max(t.r,t.b)*1.24*SHOW,roll=clamp(t.rz*.7,-1,1),cs=Math.cos(roll)*h,sn=Math.sin(roll)*h
    const x=t.x*SHOW,y=FLOOR+t.y*SHOW,z=t.z*SHOW,tile=KINDS.indexOf(t.k),u=tile%COLS,v=COLS-1-Math.floor(tile/COLS)
    ;[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([e,f],j)=>{
     const rx=e*cs-f*sn,up=e*sn+f*cs
     pos.set([x+rx,y+up*cy,z+up*cz],i*12+j*3)
     uv.set([(u+(e+1)/2)/COLS,(v+(f+1)/2)/COLS],i*8+j*2)
    })
    index.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3)
   })
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setIndex(index)
   a.pile=new T.Mesh(geo,this.plush||=lit(0xffffff,1.12,{map:this.art,alphaTest:.4}))
  }
  a.geo.add(a.pile);this.reflected=null
 }
 // The player has the say over a cabinet: whoever is at it, or heading for it, makes room.
 wanted(spot,pos){
  const near=Math.hypot(pos.x-spot.x,pos.z-spot.z)
  return spot.m?this.path?.m===spot.m||near<1.2:near<1
 }
 others(guest,pos){return [pos,...this.guests.filter(g=>g!==guest).map(g=>g.pos)]}
 keep(pos,r,wide=4.1){
  pos.x=clamp(pos.x,-wide,wide);pos.z=clamp(pos.z,-1.5,3.3)
  for(let n=0;n<2;n++)for(const o of this.blocks)clearOf(pos,r,o)
 }
 qualityChanged(){
  this.key.castShadow=!compact
  if(compact){
   this.target.dispose()
   this.key.shadow.dispose()
   this.key.shadow.map=null
  }
  this.floor.material.needsUpdate=true
  this.reflected=null;this.frame=0
 }
 reflect(renderer){
  const m=this.mirror,c=this.camera
  // People keep moving, so the floor is refreshed every other frame even when the lens is still.
  const sig=c.position.toArray().join(',')+','+c.aspect+','+this.near.id+','+this.path?.m?.id
  // On phones the floor keeps its previous projection between updates, even while walking.
  const frame=this.frame++
  if(lite){
   this.key.shadow.autoUpdate=false
   this.key.shadow.needsUpdate=!frame||frame%3===1
   if(frame%3&&this.reflected&&this.lastAspect===c.aspect)return
   this.lastAspect=c.aspect
  }else if(this.reflected===sig&&frame%2)return
  this.reflected=sig
  m.copy(c);m.position.y=-c.position.y
  c.getWorldDirection(this.forward);this.forward.y*=-1
  m.lookAt(this.forward.add(m.position));m.updateMatrixWorld()
  this.projection.multiplyMatrices(m.projectionMatrix,m.matrixWorldInverse)
  this.floor.visible=false
  const saved=renderer.shadowMap.autoUpdate
  renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(this.target);renderer.render(this.scene,m)
  renderer.shadowMap.autoUpdate=saved
  this.floor.visible=true
 }
 tap(e){
  const ray=pointFrom(e,this.camera)
  let a=ray.intersectObjects([...this.list,...this.shop].map(b=>b.zone),false)[0]
  const shop=this.shop.find(s=>s.zone===a?.object)
  if(shop){this.path={x:shop.x,z:shop.z,m:'shop',yaw:shop.yaw};return}
  if(a){
   let target=this.list.find(b=>b.zone===a.object)
   this.path={...target.dest,m:target.m,yaw:target.yaw}
  }else{
   let v=ray.ray.intersectPlane(new T.Plane(new V(0,1,0),0),new V())
   if(v)this.path={x:clamp(v.x,-3.7,3.7),z:clamp(v.z,-1.4,3.28)}
  }
 }
 tick(pos,dx,dz,dt,time,activate){
  const me=this.actor
  if(this.pending.length){
   const id=this.pending.shift(),board=new Board(machines[id],this.seed,this.saved[id])
   this.stock(id,board.toys.filter(t=>!t.out))
   if(android||compact)this.previewBoards.set(id,board)
  }
  if(dx||dz){this.path=null;this.slow=0}
  if(this.path){
   const a=this.path,dist=Math.hypot(a.x-pos.x,a.z-pos.z)
   // Arrived, or as close as the people already there allow.
   if(dist<.1||dist<.6&&this.slow>.7){
    this.path=null;this.slow=0
    if(a.m){me.p.rotation.y=a.yaw??this.list[a.m.id]?.yaw??PI;activate(a.m)}
   }else{
    const approach=Math.min(1,dist/.48)
    dx=(a.x-pos.x)/dist*approach;dz=(a.z-pos.z)/dist*approach
   }
  }
  const bx=pos.x,bz=pos.z
  const turn=dx||dz?me.face(Math.atan2(dx,dz),dt,24):0
  const stride=2.48*dt*Math.max(0,Math.cos(turn))
  pos.x+=dx*stride;pos.z+=dz*stride
  this.keep(pos,.3,3.7)
  // Walking into someone stops the player short; standing still, it is the customers who step aside.
  if(dx||dz)for(const g of this.guests){
   const ox=pos.x-g.pos.x,oz=pos.z-g.pos.z,od=Math.hypot(ox,oz)||1e-3
   if(od<.64){pos.x+=ox/od*(.64-od)*.5;pos.z+=oz/od*(.64-od)*.5}
  }
  const moved=dt>0?Math.hypot(pos.x-bx,pos.z-bz)/dt:0
  this.slow=this.path&&moved<.6?this.slow+dt:0
  me.p.position.set(pos.x,0,pos.z)
  let min=Infinity
  for(const a of this.list){
   const d=Math.hypot(pos.x-a.dest.x,pos.z-a.dest.z)
   if(d<min){min=d;this.near=a.m}
  }
  // Turn to face the controls when the player reaches a cabinet.
  const here=this.list[this.near.id],at=min<.4&&!dx&&!dz
  if(at)me.face(here.yaw,dt,6)
  me.pose(dt,time,moved,at&&Math.abs(Math.atan2(Math.sin(here.yaw-me.p.rotation.y),Math.cos(here.yaw-me.p.rotation.y)))<.3?1:0)
  for(const a of this.list){
   a.marker.visible=(this.path?.m?.id??this.near.id)===a.m.id
   a.pointer.position.y=-.31-(reduced?0:Math.cos(time*4)*.023)
  }
  for(const g of this.guests)g.tick(this,pos,dt,time,this.walk)
  // The lens rides above and behind the player and eases a little to the right near a cabinet, so the
  // glass being faced stays in view over the shoulder.
  const c=this.camera,ratio=c.aspect=innerWidth/innerHeight,port=ratio<.85
  const side=(port?.3:.8)*smooth(1-min/2.2)
  const tx=pos.x*(port?.86:.6)+side,ty=port?4.2:3.95,tz=pos.z*.8+(port?6.7:5.5)
  // At the entrance, pan toward the side row before a corner machine is selected.
  const lead=port?clamp(pos.x*1.25,-1.29,1.29)*smooth((3.7-Math.abs(pos.x))/1.65)*smooth((pos.z+.3)/1.75):0
  const lx=pos.x*(port?.9:.72)+side*.3+lead,lz=-1+pos.z*.55
  if(!this.eye){this.eye=new V(tx,ty,tz);this.look=new V(lx,1.15,lz)}
  // A tall screen frames a narrow slice: it zooms on the row and keeps the feet above the controls.
  this.look.y=port?.72:1.15
  const k=dt>0?Math.min(1,dt*(port?9:6)):+(Math.abs(this.eye.z-tz)>3)
  this.eye.x+=(tx-this.eye.x)*k;this.eye.y+=(ty-this.eye.y)*k;this.eye.z+=(tz-this.eye.z)*k
  this.look.x+=(lx-this.look.x)*k;this.look.z+=(lz-this.look.z)*k
  c.fov=port?55:50
  c.position.copy(this.eye);c.lookAt(this.look)
  c.updateProjectionMatrix()
  // Nobody stands in the picture between the lens and the player.
  const ax=pos.x-c.position.x,az=pos.z-c.position.z,al=Math.hypot(ax,az)||1
  for(const g of this.guests){
   const gx=g.pos.x-c.position.x,gz=g.pos.z-c.position.z,along=(gx*ax+gz*az)/al,off=Math.abs(gx*az-gz*ax)/al
   let a=along<al-.45?smooth((off-.55)/.8):1
   a=Math.min(a,smooth((Math.hypot(gx,gz)-2.2)/1.4))
   g.alpha+=(a-g.alpha)*(dt>0?Math.min(1,dt*8):1);g.body.fade(g.alpha)
  }
 }
}
