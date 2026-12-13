import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Keep the color buffer in linear light. The smaller pyramid levels supply
// progressively wider haloes without large blur kernels on mobile GPUs.
export function createFilm(renderer) {
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const make = depthBuffer => new T.WebGLRenderTarget(2, 2, {
    depthBuffer, type: hdr ? T.HalfFloatType : T.UnsignedByteType
  })
  const sceneColor = make(true)
  const levels = Array.from({length:5}, () => make(false))
  const pass = (uniforms, fragmentShader) => new FullScreenQuad(new T.ShaderMaterial({
    depthTest:false, depthWrite:false, uniforms,
    vertexShader: `varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: 'varying vec2 v;\n' + fragmentShader
  }))
  const blur = pass({src:{value:null}, stepUV:{value:new T.Vector2()}, threshold:{value:0}}, `
    uniform sampler2D src;
    uniform vec2 stepUV;
    uniform float threshold;
    vec3 sampleAt(vec2 q) {
      vec3 c=texture2D(src, q).rgb;
      float l=max(c.r,max(c.g,c.b));
      return min(c,vec3(9.))*smoothstep(threshold, threshold+.32, l);
    }
    void main() {
      vec2 a=stepUV, b=stepUV*vec2(1.,-1.);
      vec3 c=sampleAt(v)*4.;
      c+=sampleAt(v+a)+sampleAt(v-a)+sampleAt(v+b)+sampleAt(v-b);
      c+=(sampleAt(v+vec2(a.x,0.))+sampleAt(v-vec2(a.x,0.))+
          sampleAt(v+vec2(0.,a.y))+sampleAt(v-vec2(0.,a.y)))*2.;
      gl_FragColor=vec4(c/16.,1.);
    }`)
  const final = pass({src:{value:sceneColor.texture}, layers:{value:levels.map(l=>l.texture)}, flash:{value:0}},`
    uniform sampler2D src, layers[5];
    uniform float flash;
    void main() {
      vec3 c=texture2D(src,v).rgb;
      vec3 glow=texture2D(layers[0],v).rgb*.19+texture2D(layers[1],v).rgb*.22+
                texture2D(layers[2],v).rgb*.26+texture2D(layers[3],v).rgb*.32+
                texture2D(layers[4],v).rgb*.39;
      vec2 p=v-.5;
      c=(c+glow*.88)*(1.055-.98*dot(p,p));
      c+=vec3(1.,.81,.54)*flash;
      vec3 peak=max(c-.68,0.);
      c=min(c,vec3(.68))+.32*(1.-exp(-peak/.32));
      c=sRGBTransferOETF(vec4(c,1.)).rgb;
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      gl_FragColor=vec4(c+(grain-.5)*.012,1.);
    }`)
  return {
    size(w,h) {
      renderer.setSize(w,h,false)
      sceneColor.setSize(w,h)
      levels.forEach(l=>l.setSize(w=Math.max(1,w>>1),h=Math.max(1,h>>1)))
    },
    draw(scene,camera,flash) {
      renderer.setRenderTarget(sceneColor)
      renderer.render(scene,camera)
      let src=sceneColor
      const u=blur.material.uniforms
      for(const level of levels) {
        u.src.value=src.texture
        u.threshold.value=src===sceneColor ? (hdr?.76:.58) : -.32
        const step=src===sceneColor?.72:1.26
        u.stepUV.value.set(step/src.width,step/src.height)
        renderer.setRenderTarget(level)
        blur.render(renderer)
        src=level
      }
      renderer.setRenderTarget(null)
      final.material.uniforms.flash.value=flash
      final.render(renderer)
    }
  }
}
