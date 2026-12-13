// Lightweight snow globe for browsers without WebGL 2.
import {createMusic} from './music.js'
const canvas=document.querySelector('canvas')
const ctx=canvas.getContext('2d')
const music=createMusic()
const sound=document.querySelector('button')
const dots=Array.from({length:108},()=>[Math.random(),Math.random(),Math.random()])
const bursts=[]
document.body.classList.add('snow-globe')
const photo=new Image()
photo.onload=()=>{
  canvas.style.background='url("'+photo.src+'") center/contain no-repeat'
  document.body.classList.add('ready')
}
photo.src='./card.jpg'
const valley=new Image()
valley.src='./valley.jpg'
function resize(){
  canvas.width=innerWidth*2
  canvas.height=innerHeight*2
  ctx.scale(2,2)
}
resize()
window.addEventListener('resize',resize)
document.addEventListener('visibilitychange',()=>music.pause(document.hidden))
let started=false, settlingAt=Infinity
const greeting=document.querySelector('#greeting')
function sparkle(x,y,tap){
  if(tap){
    music.start()
    if(!started){
      music.launch()
      settlingAt=performance.now()+18000
      setTimeout(()=>{
        greeting.classList.add('show')
        greeting.setAttribute('aria-hidden','false')
      },19400)
    }
    started=true
    sound.classList.add('active')
  }
  if(!started)return
  music.chime(9-Math.floor(y/innerHeight*9))
  bursts.push({x,y,start:performance.now(),n:tap?44:8})
}
canvas.onpointerdown=e=>sparkle(e.clientX,e.clientY,true)
canvas.onpointermove=e=>sparkle(e.clientX,e.clientY,false)
canvas.onkeydown=e=>{if(['Enter','Space'].includes(e.code))sparkle(innerWidth/2,innerHeight*.3,true)}
sound.onclick=()=>sound.classList.toggle('muted',music.toggleMute())
function draw(now){
  ctx.clearRect(0,0,innerWidth,innerHeight)
  if(now>settlingAt && valley.naturalWidth){
    const center=innerWidth*(innerWidth>=innerHeight ? .725 : .5)
    const w=innerHeight*valley.naturalWidth/valley.naturalHeight
    ctx.globalAlpha=Math.min(1,(now-settlingAt)/1600)
    ctx.fillStyle='#050d26'
    ctx.fillRect(0,0,innerWidth,innerHeight)
    ctx.drawImage(valley,center-w/2,0,w,innerHeight)
    ctx.globalAlpha=1
  }
  ctx.fillStyle='#fffc'
  for(const [x,y,r] of dots){
    ctx.beginPath()
    ctx.arc(x*innerWidth+12*Math.sin(now*.001+y*40),(innerHeight*y+now*(.02+.045*r))%innerHeight,.4+2*r,0,7)
    ctx.fill()
  }
  for(let i=bursts.length-1;i>=0;i--){
    const {x,y,start,n}=bursts[i]
    const a=(now-start)/1150
    if(a>1){bursts.splice(i,1);continue}
    ctx.fillStyle='#ffe8a3'
    ctx.globalAlpha=1-a
    for(let k=0;k<n;k++){
      const r=(1-(1-a)**4)*(1+k%4)*n*.61
      ctx.beginPath()
      ctx.arc(x+r*Math.sin(k*2.4),y+r*Math.cos(k*2.4)+59*a*a,2.6-a,0,7)
      ctx.fill()
    }
  }
  ctx.globalAlpha=1
  requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
