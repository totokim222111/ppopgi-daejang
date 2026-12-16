import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {catalog} from '../src/catalog.js'
import {Claw} from '../src/claw.js'
import {machines} from '../src/sim.js'
import {environment,images} from '../src/stage.js'

export async function renderMerch(save){
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.23
 const scene=new T.Scene(),loader=new GLTFLoader()
 const lens=new T.OrthographicCamera(-.5,.5,.5,-.5,.01,35)
 lens.position.z=8
 const light=(color,intensity,x,y,z)=>{
  const l=new T.DirectionalLight(color,intensity)
  l.position.set(x,y,z);scene.add(l);return l
 }
 const key=light(0xffead7,2.24,-4,6,4)
 const back=light(0x86eeff,2.4,-3,3,-4)
 const rim=light(0xff9fb6,1.8,4,2,-3)
 const hemi=new T.HemisphereLight(0xf4faff,0xffd2df,1.51)
 scene.add(hemi)
 const all={}
 const output=async k=>{
  renderer.render(scene,lens)
  await save(k,renderer.domElement.toDataURL('image/webp',.95).split(',')[1])
 }
 renderer.setSize(384,384)
 for(const k of Object.keys(catalog)){
  const {scene:model}=await loader.loadAsync('/prizes/'+k+'.glb')
  const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3())
  const pivot=all[k]=new T.Group()
  model.position.copy(bounds.getCenter(new T.Vector3())).negate()
  model.traverse(o=>{if(o.isMesh){
   o.material.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float v=fract(sin(dot(gl_FragCoord.xy,vec2(42.5,17.7)))*41389.21);
    outgoingLight*=.93+.14*v;
    outgoingLight+=vec3(.05)*pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
    #include <opaque_fragment>
   `)}
  }})
  pivot.add(model);pivot.scale.setScalar(.968/Math.max(size.y,size.x))
  pivot.rotation.set(.075,-.105,-.015)
  scene.add(pivot);await output('prizes/'+k);pivot.removeFromParent()
 }
 // Studio still. Use the game claw against the same arcade panorama as the glass.
 renderer.setSize(2304,1296)
 const picture=images.reflect=new Image()
 picture.src='/reflect.webp';await picture.decode()
 scene.environment=environment(renderer)
 scene.environmentIntensity=.32
 Object.assign(lens,{left:-1.778,right:1.778,top:1,bottom:-1})
 lens.updateProjectionMatrix()
 const bg=document.createElement('canvas');bg.width=2048;bg.height=1152
 const c=bg.getContext('2d')
 c.fillStyle='#051731';c.fillRect(0,0,bg.width,bg.height)
 c.filter='blur(13px) saturate(185%)';c.drawImage(picture,-110,-140,2440,1470)
 c.filter='none'
 const shade=c.createLinearGradient(0,0,2048,0)
 shade.addColorStop(0,'#041128f5');shade.addColorStop(.37,'#081931c9');shade.addColorStop(1,'#17072c1a')
 c.fillStyle=shade;c.fillRect(0,0,2048,1152)
 for(let j=0;j<85;j++){
  c.fillStyle=['#ffa75666','#ffbce43b','#a7f2ff4d'][j%3];c.beginPath()
  c.arc(1700+Math.sin(j*1.736)*620,517+Math.cos(j*2.75)*594,2+Math.abs(Math.sin(j))*11,0,2*Math.PI);c.fill()
 }
 scene.background=new T.CanvasTexture(bg); scene.background.colorSpace=T.SRGBColorSpace
 function place(k,x,y,z,s,rz,ry=0){
  const p=all[k];scene.add(p);p.position.set(x,y,z);p.scale.multiplyScalar(s)
  p.rotation.set(.09,ry,rz)
 }
 place('kirby',.91,.039,0,1.29,-.22,-.11)
 place('pikachu',.13,-.917,.2,1.17,.23,.14)
 place('gengar',-.55,-1.13,.14,.98,-.27)
 place('snorlax',-1.32,-1.17,.27,1.17,.29)
 place('toad',1.66,-.975,.43,1.25,-.28,-.2)
 place('mario',.87,-1.145,.51,1.38,.12,-.19)
 const gripper=new T.Group();scene.add(gripper)
 const claw=new Claw(gripper,1.29,machines[1])
 gripper.position.set(.89,-.11,0)
 gripper.rotation.z=-.07;gripper.rotation.y=.21
 claw.move({x:0,y:0,z:0,closed:.39})
 key.intensity=1.92;back.intensity=4.25;rim.intensity=3.7;hemi.intensity=1.04
 await output('cover')
 renderer.dispose()
}
