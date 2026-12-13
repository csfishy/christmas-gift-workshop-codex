import '@fontsource/great-vibes/latin-400.css'
import './greeting.css'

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
