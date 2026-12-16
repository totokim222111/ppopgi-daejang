import * as T from 'three'
import {canvas,images,panel,lite,compact} from './stage.js'
import {rng} from './sim.js'

// What years of hands, cloths and dust leave on a pane, as three masks in one texture:
// R skin grease (finger pads, palm smears, a forehead), G the film a damp cloth leaves in arcs and the runs of
// spray cleaner, B dust that settles on the lower edge and in the corners. w,h are the pane's size in cabinet units.
export function grime(seed,w,h,size=compact?256:lite?512:1024){
 const map=canvas(size,size,(c,W,H)=>{
  const r=rng(seed),px=W/w,py=H/h
  c.fillStyle='#000';c.fillRect(0,0,W,H)
  c.globalCompositeOperation='lighter';c.filter='blur(5px)'
  // Cloth film: a few sweeps of the arm, each a bundle of parallel arcs.
  for(let n=0;n<9;n++){
   const cx=r()*W,cy=H*(.2+r()*.9),R0=(.5+r()*1.4)*px,a0=r()*6.28,sweep=.6+r()*1.3
   for(let i=0;i<26;i++){
    c.strokeStyle='rgba(0,255,0,'+(.01+r()*.022)+')';c.lineWidth=(.03+r()*.09)*px
    c.beginPath();c.arc(cx,cy,R0+(i-13)*.022*px*(1+r()*.4),a0,a0+sweep);c.stroke()
   }
  }
  // Runs of cleaner that dried before they were wiped.
  for(let n=0;n<14;n++){
   const x=r()*W,y=r()*H*.6,l=(.2+r()*.9)*py,g=c.createLinearGradient(0,y,0,y+l)
   g.addColorStop(0,'rgba(0,255,0,0)');g.addColorStop(.15,'rgba(0,255,0,.09)');g.addColorStop(1,'rgba(0,255,0,0)')
   c.fillStyle=g;c.fillRect(x,y,(.006+r()*.012)*px,l)
  }
  c.filter='blur(1.2px)'
  // Hands. People lean on the glass at chest height and children press on it lower down; the middle of the pane,
  // where everyone looks through, gets wiped most often.
  const print=(x,y,rot,size,a)=>{
   c.save();c.translate(x,y);c.rotate(rot)
   const g=c.createRadialGradient(0,0,0,0,0,size)
   g.addColorStop(0,'rgba(255,0,0,'+a+')');g.addColorStop(.7,'rgba(255,0,0,'+a*.7+')');g.addColorStop(1,'rgba(255,0,0,0)')
   c.scale(.72,1);c.fillStyle=g;c.beginPath();c.arc(0,0,size,0,6.3);c.fill()
   // Ridges: the grease sits in lines.
   c.globalCompositeOperation='destination-out';c.strokeStyle='rgba(0,0,0,.35)';c.lineWidth=size*.07
   for(let k=1;k<5;k++){c.beginPath();c.ellipse(0,size*.2,size*k*.2,size*k*.17,0,3.4,6.1);c.stroke()}
   c.restore();c.globalCompositeOperation='lighter'
  }
  for(let n=0;n<34;n++){
   const side=r()<.55,x=side?(r()<.5?r()*.22:1-r()*.22)*W:r()*W,y=H*(side?.3+r()*.6:.52+r()*.42)
   const tip=.085*px*(.8+r()*.4)/2,rot=(r()-.5)*1.2,fingers=2+Math.floor(r()*3),a=.1+r()*.22
   for(let k=0;k<fingers;k++)print(x+(k-fingers/2)*tip*2.1*Math.cos(rot)+r()*4,y+Math.abs(k-1.5)*tip*.9+(k-fingers/2)*tip*2.1*Math.sin(rot),rot+(r()-.5)*.3,tip*(.85+r()*.3),a)
   // Half the time the hand slid before it left.
   if(r()<.5){
    const l=(.08+r()*.3)*py,g=c.createLinearGradient(0,y,0,y+l)
    g.addColorStop(0,'rgba(255,0,0,'+a*.5+')');g.addColorStop(1,'rgba(255,0,0,0)')
    c.fillStyle=g;c.fillRect(x-fingers*tip,y,fingers*tip*2,l)
   }
  }
  for(let n=0;n<5;n++){
   const x=(.15+r()*.7)*W,y=H*(.5+r()*.32),s=(.09+r()*.07)*px,g=c.createRadialGradient(x,y,0,x,y,s)
   g.addColorStop(0,'rgba(255,0,0,.13)');g.addColorStop(1,'rgba(255,0,0,0)');c.fillStyle=g;c.fillRect(x-s,y-s,s*2,s*2)
  }
  c.filter='none'
  // Dust: thick on the bottom ledge, creeping up the frame, a fine scatter elsewhere.
  const edge=(x0,y0,x1,y1,a)=>{const g=c.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,'rgba(0,0,255,'+a+')');g.addColorStop(.35,'rgba(0,0,255,'+a*.3+')');g.addColorStop(1,'rgba(0,0,255,0)');c.fillStyle=g;c.fillRect(0,0,W,H)}
  edge(0,H,0,H-.3*py,.85);edge(0,0,.16*px,0,.4);edge(W,0,W-.16*px,0,.4);edge(0,0,0,.2*py,.3)
  for(const [x,y] of [[0,H],[W,H]]){const g=c.createRadialGradient(x,y,0,x,y,.55*px);g.addColorStop(0,'rgba(0,0,255,.7)');g.addColorStop(1,'rgba(0,0,255,0)');c.fillStyle=g;c.fillRect(0,0,W,H)}
  for(let i=0;i<2600;i++){const y=H*Math.sqrt(Math.sqrt(r()));c.fillStyle='rgba(0,0,255,'+(.05+r()*.22)+')';c.fillRect(r()*W,y,1+r()*1.2,1+r()*1.2)}
  // Residue of a notice that was peeled off, in an upper corner.
  c.fillStyle='rgba(120,90,60,.5)';const sx=W*(.78+r()*.06),sy=H*(.07+r()*.04);c.fillRect(sx,sy,.42*px,.26*py)
  c.globalCompositeOperation='destination-out';c.fillStyle='rgba(0,0,0,.75)';c.fillRect(sx+6,sy+6,.42*px-12,.26*py-12)
  // The glass in front of the playfield is the cleanest part.
  const clear=c.createRadialGradient(W/2,H*.56,W*.1,W/2,H*.56,W*.52)
  clear.addColorStop(0,'rgba(0,0,0,.72)');clear.addColorStop(.6,'rgba(0,0,0,.55)');clear.addColorStop(1,'rgba(0,0,0,0)')
  c.fillStyle=clear;c.fillRect(0,H*.08,W,H*.74)
 })
 map.colorSpace=T.NoColorSpace;map.anisotropy=4
 // Hairline scratches: keys, rings, bag buckles. They only show where a lamp is reflected across them.
 const scratch=canvas(size,size,(c,W,H)=>{
  const r=rng(seed+77)
  c.fillStyle='#000';c.fillRect(0,0,W,H);c.lineCap='round'
  for(let n=0;n<46;n++){
   const x=r()*W,y=H*(.25+r()*.7),a=r()*6.28,l=(.03+r()*r()*.5)*W,bend=(r()-.5)*.6
   c.strokeStyle='rgba(255,255,255,'+(.18+r()*.4)+')';c.lineWidth=.4+r()*.5
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+Math.cos(a+bend)*l*.5,y+Math.sin(a+bend)*l*.5,x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke()
  }
  // A scuffed patch at hip height where bags rub.
  for(let n=0;n<90;n++){
   const x=W*(.1+r()*.8),y=H*(.78+r()*.14),l=(.01+r()*.05)*W,a=(r()-.5)*.5
   c.strokeStyle='rgba(255,255,255,'+(.05+r()*.16)+')';c.lineWidth=.35+r()*.4
   c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke()
  }
 })
 scratch.colorSpace=T.NoColorSpace;scratch.anisotropy=4
 return {map,scratch}
}
let room
// A pane of glass as the lens sees it: the arcade behind the player mirrored in it by Fresnel's law (so it is faint
// straight on and strong at a glancing angle, and slides across the pane as the lens moves), plus the dirt, which
// glows wherever the room's light falls on it. Colours are linear and go through the cabinet's tone mapping.
export function pane(scene,x,y,z,w,h,turn=0,o={}){
 if(!room){room=new T.Texture(images.reflect);room.colorSpace=T.SRGBColorSpace;room.wrapS=T.MirroredRepeatWrapping;room.wrapT=T.ClampToEdgeWrapping;room.needsUpdate=true}
 const {map,scratch}=o.maps||grime(o.seed||11,w,h)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  uniforms:{room:{value:room},grime:{value:map},scratch:{value:scratch},fade:{value:1},mirror:{value:o.mirror??1},dirt:{value:o.dirt??1},open:{value:o.open??0},glow:{value:new T.Color(o.glow||'#ffffff')}},
  vertexShader:`varying vec3 wp;varying vec3 wn;varying vec2 st;varying vec4 clip;
   void main(){st=uv;vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;wn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;clip=gl_Position;}`,
  fragmentShader:`uniform sampler2D room;uniform sampler2D grime;uniform sampler2D scratch;uniform float fade;uniform float mirror;uniform float dirt;uniform float open;uniform vec3 glow;
   varying vec3 wp;varying vec3 wn;varying vec2 st;varying vec4 clip;
   void main(){
    vec3 V=normalize(cameraPosition-wp),N=normalize(wn);
    if(dot(N,V)<0.)N=-N;
    float c=max(dot(N,V),0.);
    /* Two faces of float glass. */
    float F=min(1.,.078+.92*pow(1.-c,5.));
    vec3 R=reflect(-V,N),side=normalize(cross(vec3(0.,1.,0.),N));
    /* Where the mirrored ray lands on the room: by its angle round the pane, so a glancing view is not smeared out. */
    vec2 at=vec2(.5+atan(dot(R,side),max(.05,dot(R,N)))*.29+dot(wp,side)*.045,.47+R.y*.5+wp.y*.035);
    vec3 lamp=texture2D(room,at).rgb;
    lamp=lamp*.7+lamp*lamp*1.5;
    vec3 g=texture2D(grime,st,open*1.5).rgb*dirt;
    float line=texture2D(scratch,st).r*dirt;
    float path=1./max(.5,c);
    vec3 soft=texture2D(room,at,5.).rgb;
    /* Light that reaches the dirt: the room in front, and the cabinet's own lamp strips, which sit in the corners. */
    float post=pow(abs(st.x-.5)*2.,4.);
    vec3 fill=vec3(.5,.72,.9)*.05+soft*.55+glow*post*.5;
    /* The player stands in front of what they are looking at, so around the line of sight the pane gives back only
       their own dark shape and a faint, shapeless veil of the room; lamps and neighbours show sharply towards the top
       and the two sides of the view. A side pane is looked along, not through, and has no such shadow. */
    vec2 ndc=clip.xy/clip.w;
    float edge=max(max(smoothstep(.5,.92,abs(ndc.x)),smoothstep(.4,.9,ndc.y)),open);
    vec3 seen=mix(soft*.4,lamp,edge);
    /* A scratch is a tiny groove: it throws white light at the lens only from a lamp that lies across it. */
    float glint=dot(lamp,vec3(.3,.6,.1));
    vec3 add=seen*F*mirror*mix(.3,1.,edge)*(1.+g.g*1.5)+fill*(g.r*.9+g.g*.5+g.b*.8)*path+vec3(.8,.87,1.)*line*smoothstep(.3,1.2,glint)*min(glint,1.4)*.2+soft*line*.02;
    float veil=clamp((g.b*.26+g.r*.09+g.g*.05)*path,0.,.5);
    gl_FragColor=vec4(add*fade,veil*fade);
   }`
 })
 const m=panel(scene,material,x,y,z,w,h)
 m.rotation.y=turn
 return m
}

// The back wall is a sheet of mirrored acrylic, as in most cabinets: it doubles the pile and shows the claw from
// behind. It is a real mirror image, drawn from where the lens would stand behind the wall, but a dull one: the
// sheet is never flat, its silver gives back about half the light, and dust and scratches lie over it.
export function mirror(scene,x,y,z,w,h,o={}){
 const {map,scratch}=o.maps||grime(o.seed||19,w,h,512)
 const target=new T.WebGLRenderTarget(4,4,{type:lite?T.UnsignedByteType:T.HalfFloatType})
 const eye=new T.PerspectiveCamera(),vp=new T.Matrix4(),dir=new T.Vector3()
 const material=new T.ShaderMaterial({
  uniforms:{view:{value:target.texture},vp:{value:vp},texel:{value:new T.Vector2()},grime:{value:map},scratch:{value:scratch},glow:{value:new T.Color(o.glow||'#ffffff')},dirt:{value:o.dirt??1}},
  vertexShader:`varying vec3 wp;varying vec2 st;
   void main(){st=uv;vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`uniform sampler2D view;uniform sampler2D grime;uniform sampler2D scratch;uniform mat4 vp;uniform vec2 texel;uniform vec3 glow;uniform float dirt;
   varying vec3 wp;varying vec2 st;
   void main(){
    vec4 q=vp*vec4(wp,1.);
    vec2 at=q.xy/q.w*.5+.5;
    /* Slow waves in the sheet bend the picture; they show most on straight things such as the posts. */
    at+=vec2(sin(wp.y*2.3+wp.x*1.1)+.5*sin(wp.x*5.1+1.7),sin(wp.x*1.9+.6)+.5*sin(wp.y*4.3))*.0026;
    /* One sheet of acrylic mirror: it bows a little, so the picture bends slowly across it, and comes back a
       little dimmer and greener than the thing itself. */
    at+=texel*vec2(sin(st.y*5.+st.x*3.)*2.5,sin(st.x*7.)*sin(st.y*3.+1.)*2.5);
    vec3 img=texture2D(view,at).rgb*.44;
    img+=(texture2D(view,at+texel*vec2(1.3,.5)).rgb+texture2D(view,at-texel*vec2(1.3,.5)).rgb+texture2D(view,at+texel*vec2(-.5,1.3)).rgb+texture2D(view,at-texel*vec2(-.5,1.3)).rgb)*.14;
    vec3 g=texture2D(grime,st).rgb*dirt;
    float line=texture2D(scratch,st).r*dirt;
    float film=clamp(.1+g.b*.5+g.g*.25+g.r*.15,0.,.8);
    /* Darker towards the frame, where the sheet bows away from the wall. */
    float bow=1.-.35*smoothstep(.25,.5,max(abs(st.x-.5),abs(st.y-.5)));
    vec3 col=img*vec3(.5,.57,.57)*(1.-film)*bow;
    col+=(glow*.1+vec3(.035,.045,.06))*film+vec3(.5,.55,.6)*line*.03;
    gl_FragColor=vec4(col,1.);
   }`
 })
 const m=panel(scene,material,x,y,z,w,h)
 let frame=0
 m.userData.target=target
 m.userData.render=(renderer,scn,camera)=>{
  // The sheet is dull and wavy, so it is redrawn every other frame, and every third on a phone:
  // the second pass over a full pile is the dearest thing in the cabinet.
  if(frame++%(lite?3:2))return
  const tall=lite?320:600,wide=Math.round(Math.max(200,Math.min(1100,tall*camera.aspect)))
  if(target.width!==wide||target.height!==tall){target.setSize(wide,tall);material.uniforms.texel.value.set(1/wide,1/tall)}
  eye.copy(camera);eye.layers.set(0);eye.layers.enable(1)
  eye.position.z=2*z-camera.position.z
  camera.getWorldDirection(dir);dir.z*=-1
  eye.lookAt(dir.add(eye.position));eye.updateMatrixWorld()
  vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  renderer.setRenderTarget(target);renderer.render(scn,eye)
 }
 return m
}
const noise=`float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
 float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1.,0.,0.)),f.x),mix(h3(i+vec3(0.,1.,0.)),h3(i+vec3(1.,1.,0.)),f.x),f.y),
   mix(mix(h3(i+vec3(0.,0.,1.)),h3(i+vec3(1.,0.,1.)),f.x),mix(h3(i+vec3(0.,1.,1.)),h3(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}`
// A copy of a cabinet material after some years on the floor of an arcade: dust on whatever faces up, grime that has
// run down whatever stands, scuffs near the bottom, and the dull patches hands leave at their own height.
export function aged(base,wear=.5){
 const m=base.clone()
 if(compact)return m
 m.customProgramCacheKey=()=>'aged4'
 m.onBeforeCompile=shader=>{
  shader.uniforms.wear={value:wear}
  shader.vertexShader='varying vec3 agedP;varying vec3 agedN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vec4 agedW=modelMatrix*vec4(position,1.);agedP=agedW.xyz;agedN=normalize(mat3(modelMatrix)*normal);')
  shader.fragmentShader='varying vec3 agedP;varying vec3 agedN;uniform float wear;\n'+noise+'\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   float agedBig=vn(agedP*2.1),agedMid=vn(agedP*9.),agedFine=vn(agedP*41.);
   float agedUp=smoothstep(.3,.9,agedN.y);
   float agedRun=smoothstep(.5,.78,vn(vec3(agedP.x*15.,agedP.y*.8,agedP.z*15.)))*(1.-agedUp)*smoothstep(.3,.7,agedBig);
   float agedLow=smoothstep(.8,.0,agedP.y)*smoothstep(.35,.7,agedMid);
   float agedHand=smoothstep(.5,.75,vn(agedP*5.+3.))*smoothstep(.4,.7,agedFine)*smoothstep(.7,1.4,agedP.y)*smoothstep(3.1,2.,agedP.y);
   float agedW=wear*(.55+.95*wear);
   float agedDirt=clamp(agedW*(agedUp*.9*(.45+agedBig)+agedRun*.8+agedLow*.8+.12*agedBig),0.,1.);
   /* Paint knocked off by trolleys and shoes low down, and by keys and bags at hand height. */
   float agedChip=agedW*smoothstep(.7,.86,vn(agedP*17.+11.))*smoothstep(.45,.6,vn(agedP*3.1+5.))*(smoothstep(1.3,.1,agedP.y)+.35*agedHand);
   /* Round the chute every prize that was ever won has been dragged over the guard and the frame beside it. */
   float agedGate=smoothstep(-.8,-.98,agedP.x)*smoothstep(.34,.5,agedP.z)*smoothstep(.15,.3,agedP.y)*smoothstep(1.35,1.05,agedP.y);
   float agedScrape=clamp(agedW*agedGate*smoothstep(.3,.78,vn(agedP*19.+4.)*.6+vn(agedP*61.)*.4)*1.1,0.,1.);
   agedChip=clamp(agedChip+agedW*agedGate*smoothstep(.6,.78,vn(agedP*37.+9.))*.6,0.,1.);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.15,.13),clamp(agedDirt*.8+agedScrape*.55,0.,1.));
   /* A chip shows bare metal on dark paint, and a dirt-filled dent on anything pale. */
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.5,.5,.52),vec3(.13,.11,.1),smoothstep(.25,.6,dot(diffuseColor.rgb,vec3(.333)))),agedChip*.6);
   /* Years of lamp heat and smoke: everything pale has gone a little yellow. */
   diffuseColor.rgb*=mix(vec3(1.),vec3(.97,.91,.78),clamp(agedW*.75,0.,1.));
   roughnessFactor=clamp(roughnessFactor+agedDirt*.55+agedChip*.4+agedScrape*.35+agedW*agedHand*.4+agedW*(agedMid-.5)*.2,.04,1.);
  `).replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor*=1.-clamp(agedDirt*.8+agedChip*.5,0.,1.);')
 }
 return m
}
