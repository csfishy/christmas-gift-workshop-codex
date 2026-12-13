import '@fontsource/great-vibes/latin-400.css'
import './greeting.css'

// The same writing sequence runs over both the 3D scene and the fallback.
const wish=document.querySelector('#wish')
wish.setAttribute('aria-label',wish.textContent)
let cursor=2.55
for(const line of wish.children){
  const letters=Array.from(line.textContent)
  const beat=line===wish.lastElementChild ? .22 : .14
  line.setAttribute('aria-hidden','true')
  line.style.setProperty('--start',cursor+'s')
  line.style.setProperty('--duration',(beat*letters.length)+'s')
  line.replaceChildren(...letters.map((letter,i)=>{
    const glyph=document.createElement('span')
    glyph.textContent=letter
    glyph.style.setProperty('--delay',(cursor+i*beat)+'s')
    return glyph
  }))
  cursor+=beat*letters.length+.38
}
document.querySelector('#signature').style.setProperty('--sign',(cursor+.28)+'s')

const canvas=document.createElement('canvas')
canvas.setAttribute('role','button')
canvas.setAttribute('aria-label','輕觸星空，展開聖誕旅程')
canvas.tabIndex=0
document.body.prepend(canvas)
if(canvas.getContext('webgl2',{alpha:false,powerPreference:'high-performance'})){
  import('./main.js')
}else{
  import('./snow.js')
}
