import * as T from 'three'
import { random } from './winter.js'

const rand=random(243)
const tau=2*Math.PI

// Sparkle sprites have a tiny white core, golden corona and diffraction spikes.
export function cloud(count, uniforms, motion, additive=true) {
  const geo=new T.BufferGeometry()
  const data=new Float32Array(count*3)
  for(let i=0;i<data.length;i++) data[i]=rand()
  geo.setAttribute('position',new T.BufferAttribute(data,3))
  const material=new T.ShaderMaterial({
    uniforms, transparent:true,depthWrite:false,
    blending:additive?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`
      uniform float t, pixels, speed, flight;
      varying vec4 tint;
      varying float shine;
      void main(){
        vec3 s=position;
        shine=0.;
        ${motion}
      }
    `,
    fragmentShader:`
      varying vec4 tint;
      varying float shine;
      void main(){
        vec2 p=abs(gl_PointCoord*2.-1.);
        float d=length(p);
        float f=max(0.,1.-d);
        float ray=max(0.,1.-min(p.x,p.y)*14.);
        float a=mix(f*f*(3.-2.*f), f*f*f*f+ray*ray*f*.64, shine);
        gl_FragColor=vec4(tint.rgb, tint.a*a);
      }
    `
  })
  const points=new T.Points(geo,material)
  points.frustumCulled=false
  return points
}

export function makeStar() {
  const root=new T.Group()
  const pos=[], colors=[]
  const point=i=>{
    const r=i%2?.215:.5
    return [Math.sin(i*Math.PI/5)*r,Math.cos(i*Math.PI/5)*r,0]
  }
  for(let i=0;i<10;i++) {
    for(const face of [1,-1]){
      pos.push(0,0,.165*face,...point(i),...point(i+1))
      colors.push(3.7,2.2,.69,...(i%2?[1.9,.91,.123]:[1.26,.36,.021]),...(i%2?[2.4,1.41,.33]:[.92,.21,.009]))
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  root.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})))
  root.userData.pulse={value:2}
  const flare=new T.Mesh(new T.PlaneGeometry(4.6,4.6),new T.ShaderMaterial({
    uniforms:{pulse:root.userData.pulse},
    blending:T.AdditiveBlending, transparent:true, depthWrite:false, side:T.DoubleSide,
    vertexShader:`varying vec2 v;void main(){
      v=uv*2.-1.;
      vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);
      c.xy+=position.xy*length(modelMatrix[0].xyz);
      gl_Position=projectionMatrix*c;
    }`,
    fragmentShader:`varying vec2 v; uniform float pulse;
    void main(){
      float r=length(v);
      float glow=pow(max(0.,1.-r),4.);
      float beams=pow(abs(cos(atan(v.y,v.x)*3.)),50.)*pow(max(0.,1.-r*1.13),3.);
      float line=exp(-abs(v.y)*144.)*max(0.,1.-abs(v.x));
      float halo=exp(-abs(r-.14-.44*pulse)*180.)*sin(min(pulse,1.)*3.14159);
      gl_FragColor=vec4(vec3(1.,.51,.11)*(glow*.58+beams*.93+line*.38+halo*.56),1.);
    }`
  }))
  root.add(flare)
  return root
}

export function effects(scene,camera,crown) {
  const u={t:{value:0},pixels:{value:1},speed:{value:0},flight:{value:0}}
  const snow=cloud(3200,u,`
    vec3 p=(s-.5)*vec3(32.,18.,28.);
    p.y=mod(p.y-t*(.36+.67*s.z),18.);
    p.x+=.42*sin(t*.94+s.y*80.)+.35*sin(t*.25+s.z*89.);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    float d=max(1.,-eye.z);
    float a=.83*smoothstep(0.,1.,p.y)*smoothstep(.45,3.2,d)*(1.-smoothstep(15.,32.,d));
    tint=vec4(.77,.9,1.,a);
    gl_PointSize=clamp((.034+.082*fract(s.y*132.))*pixels/d,1.3,52.);
    gl_Position=projectionMatrix*eye;
  `,false)
  scene.add(snow)
  const tunnel=cloud(2000,u,`
    float z=mod(s.z*76.+flight*23.,76.);
    vec3 p=vec3((s.xy-.5)*42.,-76.+z);
    tint=vec4(mix(vec3(.41,.74,1.),vec3(1.,.62,.2),s.x),speed*smoothstep(0.,25.,z)*1.45);
    shine=1.;
    gl_PointSize=min(73.,pixels*.18/max(.2,-p.z));
    gl_Position=projectionMatrix*vec4(p,1.);
  `)
  camera.add(tunnel)
  const dust=cloud(620,u,`
    float h=fract(t*.135+s.y);
    float a=s.x*60.+t*.48;
    float r=(1.-h)*2.69+s.z*.48;
    vec3 p=vec3(r*cos(a),.39+6.51*h,r*sin(a));
    vec4 eye=modelViewMatrix*vec4(p,1.);
    tint=vec4(2.7,1.52,.42,(.51+.49*sin(7.*t+s.z*841.))*sin(h*3.14));
    shine=1.;
    gl_PointSize=(.045+.24*pow(s.z,6.))*pixels/max(1.,-eye.z);
    gl_Position=projectionMatrix*eye;
  `)
  crown.add(dust)
  const pool=4400
  const sparks=cloud(pool,u,`
    float age=(t-birth.x)/birth.y;
    if(age>=1.||age<0.||birth.y<=0.){
      gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;tint=vec4(0.);return;
    }
    float a=age*birth.y;
    vec3 p=source+velocity*(1.-exp(-a*1.6))*.625;
    p.y-=.5*a*a*birth.w;
    gl_Position=projectionMatrix*vec4(p,1.);
    shine=step(.45,s.y);
    gl_PointSize=max(1.,birth.z*pixels*(1.-age*.66)/-p.z);
    tint=vec4(rgb,(1.-age)*(.75+.25*cos(s.x*92.+a*12.)));
  `)
  sparks.material.vertexShader='attribute vec4 birth; attribute vec3 source,velocity,rgb;\n'+sparks.material.vertexShader
  camera.add(sparks)
  sparks.renderOrder=9
  const attr=n=>new T.BufferAttribute(new Float32Array(pool*n),n).setUsage(T.DynamicDrawUsage)
  const source=attr(3),velocity=attr(3),birth=attr(4),rgb=attr(3)
  const attrs={source,velocity,birth,rgb}
  for(const [name,a] of Object.entries(attrs)) sparks.geometry.setAttribute(name,a)
  let cursor=0, dirty=false
  function put(p,v,color,size,life,gravity,delay=0) {
    source.setXYZ(cursor,p.x,p.y,p.z)
    velocity.setXYZ(cursor,v.x,v.y,v.z)
    rgb.setXYZ(cursor,...color)
    birth.setXYZW(cursor,u.t.value+delay,life,size,gravity)
    cursor=(cursor+1)%pool
    dirty=true
  }
  const gold=[3.9,1.82,.32]
  const palette=[gold,[3.7,.18,.4],[.26,2.9,2.25],[1.9,.55,3.8],[.65,1.65,4.4]]
  const vec=new T.Vector3()
  let last=new T.Vector3()
  return {
    tick(time,pixels,flight,speed,high) {
      u.t.value=time
      u.pixels.value=pixels
      u.flight.value=flight
      u.speed.value=speed
      tunnel.visible=speed>.01
      snow.visible=dust.visible=high<.8
    },
    trail(p,active) {
      if(active){
        const n=Math.min(180,10+Math.floor(last.distanceTo(p)*95))
        for(let i=0;i<n;i++){
          vec.lerpVectors(last,p,i/n)
          const v=new T.Vector3().randomDirection().multiplyScalar(rand()**3*1.16)
          put(vec,v,rand()<.25?[4.,3.12,1.66]:gold,.022+rand()**4*.216,.37+rand()*.94,.43)
        }
      }
      last.copy(p)
    },
    burst(p,scale=1,index=0,firework=false) {
      const n=firework?156:40
      for(let i=0;i<n;i++) {
        const color=i%5?palette[index%palette.length]:gold
        const speed=scale*(firework?1.76+rand()*.83:rand()*2.4)
        vec.randomDirection().multiplyScalar(speed)
        const size=(.045+.117*rand())*scale
        put(p,vec,color,size,.6+rand()*(firework?1.34:.67),.82)
        if(firework) for(let j=1;j<6;j++){
          vec.multiplyScalar(.957)
          put(p,vec,color,size*.54,.56+rand()*.86,.82,j*.012)
        }
      }
    },
    flush() {
      if(dirty) for(const a of Object.values(attrs)) a.needsUpdate=true
      dirty=false
    }
  }
}
