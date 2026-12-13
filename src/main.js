import * as T from 'three'
import { createTree } from './tree.js'
import { createVillage } from './village.js'
import { createMusic } from './music.js'
import { createFilm } from './film.js'
import { winter } from './winter.js'
import { makeStar, effects } from './sparks.js'
import { constellation } from './deer.js'

const canvas=document.querySelector('canvas')
const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false})
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(48,1,.12,440)
scene.add(camera)
const film=createFilm(renderer)
const music=createMusic()
const tree=createTree(T), village=createVillage(T), sky=winter(scene)
const star=makeStar()
const fx=effects(scene,camera,tree.crown)
const stag=constellation(camera)
const moonlight=new T.DirectionalLight(0xc1d8ff,1.7)
moonlight.position.set(-6,10,-4)
const presents=new T.PointLight(0xffac5c,4.5,6)
presents.position.set(-.38,1.55,3.37)
const aura=new T.PointLight(0xffb644,4,5)
scene.fog=new T.FogExp2(0x526ead,.014)
scene.add(new T.HemisphereLight(0xb2caff,0x6a71a2,1.1),moonlight,
  presents,aura,tree.group,village.group,star)

let width,height,span,half,pixels
let quality=1
function resize() {
  width=innerWidth
  height=innerHeight
  camera.aspect=width/height
  // Preserve the whole tree on narrow phones, even with the URL bar closed.
  span=Math.max(.79,Math.min(.92,.46/camera.aspect))
  half=span*camera.aspect
  camera.fov=2*Math.atan(span*.5)*180/Math.PI
  camera.updateProjectionMatrix()
  const ratio=Math.min(devicePixelRatio,2.45,Math.sqrt(1560000/(width*height)))*quality
  const w=Math.floor(width*ratio),h=Math.floor(height*ratio)
  film.size(w,h)
  pixels=h/span
}
resize()
window.addEventListener('resize',resize)

const pointer=new T.Vector2(),sway=new T.Vector2()
const home=new T.Vector3(0,6.69,0),target=new T.Vector3(),head=new T.Vector3()
const sound=document.querySelector('button')
const greeting=document.querySelector('#greeting')
const signature=document.querySelector('#signature')
const ribbonAnchor=new T.Vector3()
let time=0,journey=-1,lastNote=-1,song=false,touched=-10
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=(a,b,x)=>{const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
const wave=(a,b,c,d,t)=>ease(a,b,t)*(1-ease(c,d,t))
function local(x,y,depth=8) {
  return new T.Vector3((x+camera.projectionMatrix.elements[8])*half*depth*.5,y*span*depth*.5,-depth)
}
function touch(x,y,tap) {
  pointer.set(x/width*2-1,1-y/height*2)
  touched=time
  const note=Math.round((pointer.y+1)*4+pointer.x*1.2)
  if(tap){
    music.start()
    sound.classList.add('active')
    if(!song){
      song=true
      journey=0
      music.launch()
    }
  }
  if(song&&(tap||note!==lastNote)){
    music.chime(note)
    lastNote=note
  }
  fx.burst(local(pointer.x,pointer.y,5),tap?.72:.29,Math.abs(note),tap&&journey>7)
}
canvas.addEventListener('pointerdown',e=>touch(e.clientX,e.clientY,true))
canvas.addEventListener('pointermove',e=>touch(e.clientX,e.clientY,false))
canvas.addEventListener('keydown',e=>{
  if(e.code==='Enter'||e.code==='Space'){e.preventDefault();touch(width/2,height/2,true)}
})
sound.onclick=()=>{
  music.start()
  const muted=music.toggleMute()
  sound.classList.toggle('muted',muted)
  sound.setAttribute('aria-pressed',String(muted))
}
document.addEventListener('visibilitychange',()=>{
  previous=performance.now()
  music.pause(document.hidden)
})

const fireworks=[
  [17.98,-.49,.48,0],[18.43,.57,.61,1],[18.99,-.64,.74,2],
  [19.68,.24,.57,4],[20.13,-.25,.43,1],[20.63,.66,.35,0],[21.14,-.59,.58,0]
]
function frame(dt) {
  time+=dt
  const prev=journey
  if(journey>=0) {
    journey+=dt
    music.setProgress(clamp(journey/22))
    if(journey>22) journey=-1
  }
  const j=journey
  const finale=j<0 ? Number(song) : ease(18.4,21.2,j)
  const wide=width>=height
  if(greeting.classList.contains('show') !== (finale>.33)){
    greeting.classList.toggle('show',finale>.33)
    greeting.setAttribute('aria-hidden',String(finale<=.33))
  }
  const fly=wave(1.5,8,14.8,18,j)
  const high=wave(3.8,8.8,14.25,17.7,j)
  const speed=wave(2.3,5.3,7.4,9.6,j)+wave(14.45,15.45,16.6,17.84,j)
  const magic=wave(0,1.25,2.9,5,j)+wave(15.9,18,20.2,22,j)+(j<0&&song?.25:0)
  const free=wave(.5,2.5,17.15,18,j)
  const liftOff=wave(1.38,3.42,3.44,6,j)+wave(15.35,16.84,16.85,17.92,j)
  if(time-touched>2)pointer.multiplyScalar(Math.exp(-dt*1.6))
  sway.lerp(pointer,1-Math.exp(-dt*3.3))
  const orbit=.26*Math.sin(time*.32)+sway.x*.74+Math.sin(j*1.83)*fly*1.85
  // Compose a clear stretch of sky above the star for the five lines of the wish.
  const base=Math.max(14.1,5.64/half)
  const distance=wide ? 15 : 20.1/span+1.25
  const endPitch=wide ? .056 : Math.atan(3.59/distance)+Math.atan(.06*span)
  const pitch=.063+fly*.27+speed*.18+sway.y*.015*(1-finale)+finale*(endPitch-.063)
  camera.position.set(orbit,3.1+(.08*Math.cos(time*.43)+sway.y*.34)*(1-finale)+fly*5+fly*fly*53+liftOff*5,
    base-fly*65-wave(.02,1.7,1.8,4,j)*1.68+finale*(distance-base))
  camera.rotation.set(pitch, Math.atan2(orbit,base+finale*(distance-base))*(1-fly)+fly*.08*Math.cos(j),.14*Math.sin(j*1.66)*speed,'YXZ')
  camera.updateMatrixWorld()
  if(wide && finale>0){
    const offset=-.225*width*finale
    if(!camera.view?.enabled||camera.view.offsetX!==offset||camera.view.height!==height){
      camera.setViewOffset(width,height,offset,0,width,height)
    }
  }else if(camera.view?.enabled){
    camera.clearViewOffset()
  }
  if(finale>.33){
    ribbonAnchor.set(0,1.35,1.9).project(camera)
    signature.style.transform=`translate3d(${Math.round(width*(1+ribbonAnchor.x)/2)}px,${Math.round(height*(1-ribbonAnchor.y)/2)}px,0) translate(-50%,-50%)`
  }
  sky(time,high,magic,half,finale)
  tree.group.visible=village.group.visible=high<.98
  tree.update(time,magic*.36)
  village.update(time)
  fx.tick(time,pixels,j,speed,high)
  const dissolve=wave(8.45,9.34,14.42,15.3,j)
  const amp=Math.min(half,.78)
  const side=-amp*.312*Math.sin((j-.53)*2.15)*(1-dissolve)
  const lift=.093+.128*Math.cos((j-.68)*2.08)+.09*liftOff
  target.set(side+sway.x*.058,(lift+sway.y*.058)*(1-dissolve),-1).multiplyScalar(7.5)
  head.copy(home).applyMatrix4(camera.matrixWorldInverse).lerp(target,free)
  star.position.copy(head).applyMatrix4(camera.matrixWorld)
  star.rotation.set(.105*Math.sin(time*1.63),.26*Math.sin(time*1.84)+free*Math.sin(j*3.1),.088*Math.cos(2*time)-free*Math.sin(j*2.7))
  star.scale.setScalar((1+.055*Math.sin(3*time)+magic*.16)*(1-free*.56)*(1-dissolve))
  star.visible=dissolve<.999
  star.userData.pulse.value=!song ? (time%4.5)/1.65 : 2
  aura.position.copy(star.position)
  aura.position.z+=.58
  aura.intensity=(4+magic*7)*(1-dissolve)
  fx.trail(head,free>0&&dissolve<1)
  stag(time,j,pixels,amp,span,sway)
  for(const [sec,x,y,i] of fireworks) {
    if(prev<sec&&j>=sec)fx.burst(local(x,y),Math.min(1.46,half*2.33),i,true)
  }
  fx.flush()
  const flash=.55*Math.exp(-Math.abs(j-18)*6)+.24*Math.exp(-Math.abs(j-9)*3)
  film.draw(scene,camera,flash)
}
let previous=performance.now(),elapsed=0,frames=0
function animate(now) {
  const dt=Math.max(0,(now-previous)*.001)
  previous=now
  if(!document.hidden){
    frame(Math.min(.5,dt))
    if(++frames>4) elapsed+=dt
    if(frames===40){
      if(elapsed>1.55&&quality>.61){
        quality*=.78
        resize()
      }
      elapsed=frames=0
    }
    document.body.classList.add('ready')
  }
  requestAnimationFrame(animate)
}
requestAnimationFrame(animate)
