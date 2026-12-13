import * as T from 'three'

export function random(seed) {
  return () => (seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296
}

const noise = `
  float hash(vec2 p) {
    vec3 v=fract(p.xyx*.1031);
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  float fbm(vec2 p){
    mat2 m=mat2(1.65,-1.21,1.21,1.65);
    float a=noise(p); p=m*p;
    a+=.5*noise(p); p=m*p;
    a+=.25*noise(p); p=m*p;
    return (a+.125*noise(p))*.533;
  }
`

export function winter(scene) {
  const rand=random(1349)
  const u={time:{value:0},high:{value:0},moon:{value:new T.Vector3()},magic:{value:0}}
  const sky=new T.Mesh(new T.SphereGeometry(350,36,24),new T.ShaderMaterial({
    uniforms:u, depthWrite:false, side:T.BackSide,
    vertexShader:`
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      }`,
    fragmentShader:`
      varying vec3 dir;
      uniform float time, high, magic;
      uniform vec3 moon;
      ${noise}
      vec3 stars(vec2 p,float n,float w) {
        p*=n;
        vec2 cell=floor(p);
        float r=hash(cell);
        vec2 d=fract(p)-.2-.6*vec2(hash(cell+12.),hash(cell+16.));
        float a=.65+.35*sin(time*(r*4.+1.)+r*417.);
        float b=1.-smoothstep(0.,w*(.65+r),length(d));
        return mix(vec3(.46,.75,1.),vec3(1.,.77,.4),hash(cell+3.))*b*a*step(.86,r);
      }
      void main(){
        vec3 D=normalize(dir);
        vec2 p=vec2(atan(D.x,-D.z),asin(D.y));
        float y=max(D.y,0.);
        vec3 c=mix(vec3(.002,.008,.059),vec3(.105,.244,.52),exp(-9.5*y));
        c=mix(c,vec3(.0013,.0025,.021),smoothstep(.12,.66,y)+high*(1.-smoothstep(.12,.66,y))*.91);
        float band=p.y-.24+.42*p.x+.12*sin(6.*p.x+time*.06);
        float dust=fbm(p*7.+fbm(p*5.)*2.+time*.019);
        c+=mix(vec3(.051,.13,.35),vec3(.36,.066,.29),dust)*exp(-band*band*14.)*dust*dust*(.19+high*1.6);
        float x=p.x+.025*sin(p.y*5.-time*.17);
        float a=.32+.072*sin(x*7.+time*.17)+.053*cos(x*12.-time*.09)+.012*sin(x*31.+time*.2);
        float h=p.y-a;
        float rays=noise(vec2(x*163.,time*.19))*.36+noise(vec2(x*41.,time*.14))*.64;
        float curtain=exp(-max(0.,h)*11.)*smoothstep(-.036,.02,h)*(.27+rays);
        c+=mix(vec3(.013,.39,.34),vec3(.24,.04,.54),smoothstep(0.,.133,h))*
          curtain*(.55+magic*.85+.7*high)*(.61+.39*sin(x*13.+time*.4));
        c+=(stars(p,52.,.072)*1.8+stars(p+2.,96.,.086)*.64+stars(p,192.,.12)*.24)
            *smoothstep(.04,.26,y+high)*(.68+high);
        vec3 M=normalize(vec3(moon.xy,-1.));
        float r=length(D-M)/moon.z;
        float moonlight=1.-smoothstep(.05,.66,high);
        c+=vec3(.19,.44,.92)*(.24*exp(-.53*r)+.52*exp(-2.*abs(r-1.)))*moonlight;
        if(r<1.035) {
          float m=fbm((D.xy-M.xy)*116.+2.);
          c=mix(c,vec3(.97,1.,1.09)*(.29+m*.92),moonlight*(1.-smoothstep(.97,1.03,r)));
        }
        gl_FragColor=vec4(c,1.);
      }`
  }))
  sky.renderOrder=-100
  sky.frustumCulled=false
  scene.add(sky)

  const land=new T.Group()
  scene.add(land)
  // Folded, snow-striped ridges, lit on one side by the moon.
  for(let j=0;j<3;j++){
    const geo=new T.PlaneGeometry(265,40,224,33)
    const pos=geo.attributes.position
    const colors=[]
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i), v=pos.getY(i)/40+.5
      const ridge= Math.abs(Math.sin(x*.071+2.1*j))*.52+Math.abs(Math.sin(x*.131+4.1*j))*.27+Math.abs(Math.cos(x*.24-j))*.21
      const height=3+j*3.9+ridge*(10+j*4.6)+rand()*1.3
      const y=height*v-1
      const z=-51-j*23-v*19+Math.sin(x*.56+v*7.)*2.+Math.sin(x*.159-v*3.)*5.+rand()*1.6
      pos.setXYZ(i,x+rand()*.59,y,z)
      const col=new T.Color(0x203561).lerp(new T.Color(0xb7d5ff),T.MathUtils.smoothstep(v+rand()*.23,.77,1.1))
      colors.push(col.r,col.g,col.b)
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.computeVertexNormals()
    land.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})))
  }
  const floor=new T.Mesh(new T.PlaneGeometry(270,250),new T.ShaderMaterial({
    uniforms:u, vertexShader:`
      varying vec3 world;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}
    `,fragmentShader:`
      varying vec3 world;
      uniform float magic, time;
      ${noise}
      void main(){
        vec2 p=world.xz;
        float d=length(p);
        float n=fbm(p*vec2(.68,2.7));
        vec3 c=mix(vec3(.082,.152,.35),vec3(.35,.5,.83),n);
        c*=1.-smoothstep(5.,15.,p.y)*.78;
        c*=.81+noise(p*192.)*.21;
        c+=vec3(1.,.42,.09)*exp(-.22*d*d)*(.89+magic);
        c+=vec3(.7,.28,.06)*exp(-abs(p.x)*2.2)*exp(-abs(p.y-3.)*.55)*n;
        float g=hash(floor(p*37.));
        c+=step(.996,g)*pow(.5+.5*sin(time*3.+g*8752.),6.)*1.65;
        c=mix(c, vec3(.112,.21,.41),smoothstep(14.,55.,d));
        gl_FragColor=vec4(c,1.);
      }
    `
  }))
  floor.rotation.x=-Math.PI/2
  land.add(floor)
  return (t,high,magic,viewWidth,finale)=>{
    u.time.value=t
    u.high.value=high
    u.magic.value=magic
    u.moon.value.set(-Math.min(.33,viewWidth*.265)-finale*viewWidth*.47,.348,Math.min(.048,viewWidth*.092))
    land.visible=high<.98
  }
}
