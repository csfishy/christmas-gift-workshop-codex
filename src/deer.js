import * as T from 'three'
import { cloud } from './sparks.js'
import { random } from './winter.js'

// A leaping stag. Each drawing is a density field only, never shown as a
// texture. Its volume is sampled in layers for the moving constellation.
const body=`M98 282 Q71 285 63 259 Q80 269 107 265
 C137 245 160 260 198 238 C229 224 239 212 256 192
 L286 152 Q261 149 254 124 Q277 124 291 141
 Q298 127 316 128 L331 125 360 107 Q370 105 368 117
 L366 124 Q368 130 349 139 Q328 155 313 155
 C309 172 309 205 308 220 L303 209 301 231
 C292 258 267 265 237 267 C196 302 168 279 143 318
 Q127 344 100 352 L74 368 Q68 400 42 424
 L37 440 23 447 27 432 34 425 Q59 389 59 363
 L85 324 Q76 301 98 282Z`
const farLegs=`M115 299Q103 330 70 342L38 349 9 388 6 403 17 396 22 385 47 360Q106 355 132 331L150 295Z
 M273 233Q319 212 338 224Q355 229 364 240L389 262 398 275 382 272 377 263 339 242 289 258Z`
const fore=`M248 244 C267 241 300 238 327 257
 Q333 264 324 275 L300 301 296 315 284 320
 286 304 310 267 Q276 271 244 267Z`
const rack=`M298 139C271 100 201 124 169 61Q187 81 201 83Q185 58 194 27Q193 68 218 89
 Q239 98 253 99Q223 75 234 47Q234 73 260 90Q244 61 260 26
 Q252 60 267 89L278 106Q285 112 292 115Q285 91 300 78Q292 102 306 132Z
 M303 130Q300 113 315 80Q306 61 317 39Q312 62 320 69Q339 40 328 14
 Q344 34 330 70Q355 52 353 37Q361 60 328 80L316 106Q335 96 342 82Q342 99 313 116L310 132Z`
const scarf=`M267 179 Q291 193 311 190L311 200Q283 203 262 187Z
 M270 187 C227 162 184 222 115 183 Q91 169 53 189 Q78 161 118 171 C179 194 224 147 270 187Z
 M269 186 Q234 183 203 210 Q176 226 135 214 Q190 215 204 197 Q227 171 269 186Z`

function sample() {
  const canvas=document.createElement('canvas')
  canvas.width=420
  canvas.height=465
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const rand=random(8974), points=[]
  const layer=(d,kind,z)=>{
    ctx.clearRect(0,0,420,465)
    const path=new Path2D(d)
    ctx.fillStyle='#545454'
    ctx.fill(path)
    ctx.strokeStyle='#ffffff'
    ctx.lineWidth=1.6
    ctx.stroke(path)
    if(kind===0){
      ctx.beginPath()
      ctx.ellipse(314,139,4,2.4,-.43,0,Math.PI*2)
      ctx.fillStyle='black'
      ctx.fill()
    }
    const pixels=ctx.getImageData(0,0,420,465).data
    for(let y=0;y<465;y++){
      for(let x=0;x<420;x++){
        const b=pixels[4*(y*420+x)]/255
        if(!b||rand()>(b>.4?.57:.166))continue
        const depth=(rand()-.5)*(b>.4?3:24)
        points.push(x+rand(),y+rand(),depth+z,kind,b)
      }
    }
  }
  layer(farLegs,1,-16)
  layer(body,0,0)
  layer(fore,2,6)
  layer(rack,3,0)
  layer(scarf,4,14)
  for(let i=0;i<80;i++){
    const a=rand()*6.283,r=rand()*5
    points.push(365+r*Math.cos(a),112+r*Math.sin(a),2,5,1)
  }
  return points
}

export function constellation(camera) {
  const data=sample()
  const u={t:{value:0},pixels:{value:1},flight:{value:0},width:{value:1}}
  const points=cloud(data.length/5,u,`
    vec3 p=shape;
    float j=flight;
    float k=detail.x;
    float edge=detail.y;
    float beat=sin(j*2.62);
    if(k==4.){
      p.y+=sin(j*4.+p.x*.037)*max(0.,265.-p.x)*.067;
    }else if(k==2.||k==1.&&p.x>200.){
      p.y+=(k==2.?1.:-1.)*beat*max(0.,p.x-269.)*.13;
    }else if(p.y>330.){
      p.x+=(k==1.?1.:-1.)*beat*(p.y-330.)*.1;
    }
    p=vec3(p.x-202.,228.-p.y,p.z);
    float start=smoothstep(8.15,10.77,j+.59*s.z+.001*p.y);
    float end=smoothstep(14.,15.66,j+.61*s.z-.001*p.x);
    float shapeMix=start*(1.-end);
    float a=s.y*6.283+shapeMix*4.2;
    vec3 orbit=vec3(cos(a),sin(a),s.x-.5)*(.27+s.x)*480.;
    p=mix(orbit,p,shapeMix);
    p+=vec3(sin(t*2.+s.z*8.),cos(t*2.+s.x*8.),0.)*(1.13-edge);
    p*=width;
    vec4 eye=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    float spark=pow(sin(t*2.+s.x*121.)*.5+.5,5.);
    float wave=exp(-.00038*pow(abs(shape.y+shape.x*.32-650.+(j-10.)*162.),2.));
    vec3 c=mix(vec3(1.1,.28,.025),vec3(2.25,1.42,.41),s.z);
    if(k==1.) c=vec3(.47,.92,1.25);
    if(k==3.) c=vec3(1.74,1.44,.81);
    if(k>=4.) c=vec3(2.1,.032,.048);
    float alpha=(.26+edge*.59)*(.54+spark*.75+wave*.65);
    tint=vec4(c,alpha*smoothstep(8.15,9.13,j)*(1.-smoothstep(14.62,15.64,j)));
    shine=step(.84,s.x);
    gl_PointSize=max(1.4,(2.1+s.y*3.2+spark*13.*shine+wave*1.3)*width*pixels/-eye.z);
  `)
  points.material.vertexShader='attribute vec3 shape;attribute vec2 detail; uniform float width;\n'+points.material.vertexShader
  const buf=new T.InterleavedBuffer(new Float32Array(data),5)
  points.geometry.setAttribute('shape',new T.InterleavedBufferAttribute(buf,3,0))
  points.geometry.setAttribute('detail',new T.InterleavedBufferAttribute(buf,2,3))
  camera.add(points)
  return (time,j,pixels,amp,span,sway)=>{
    points.visible=j>=8.15&&j<15.65
    if(!points.visible)return
    u.t.value=time
    u.flight.value=j
    u.width.value=8*Math.min(amp/473,span/582)*(.96+.05*Math.cos(j*1.03))
    u.pixels.value=pixels
    points.position.set(amp*.33*Math.sin(j-12),span*.4*Math.sin(j-12),-8)
    points.rotation.set(.14*sway.y,.34*Math.sin(j-12)+sway.x*.36,.071*Math.sin(j*1.7))
  }
}
