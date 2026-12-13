import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// All of the boughs, ornaments and presents stay in tree-local space.
export function createTree(THREE) {
  const group = new THREE.Group()
  group.name = 'Fir'
  const crown = new THREE.Group()
  group.add(crown)
  const { sin, cos, PI } = Math
  const tau = PI * 2
  let seed = 9173
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const between = (a, b) => a + (b - a) * random()
  const color = hex => new THREE.Color(hex)
  const polar = (a, y, r) => new THREE.Vector3(sin(a) * r, y, cos(a) * r)
  const radius = y => 2.15 * Math.pow(Math.max(0, (6.45 - y) / 5.57), 0.91)
  const time = { value: 0 }
  const power = { value: 0 }

  function mesh(geometry, material, parent = crown) {
    const m = new THREE.Mesh(geometry, material)
    parent.add(m)
    return m
  }

  function instances(geometry, material, items) {
    const m = new THREE.InstancedMesh(geometry, material, items.length)
    const transform = new THREE.Matrix4()
    items.forEach(({ p, r, c }, i) => {
      m.setMatrixAt(i, transform.makeScale(r, r, r).setPosition(p))
      if (c) m.setColorAt(i, c)
    })
    crown.add(m)
    return m
  }

  mesh(new THREE.ConeGeometry(1.78, 5.67, 16),
    new THREE.MeshLambertMaterial({ color: 0x052c32 })).position.y = 3.615

  // Sweeping variable elliptical sections gives each branch a dark, curved
  // underside and a frosted crown without thousands of individual meshes.
  const foliage = { points: [], colors: [], indices: [] }
  const snow = { points: [], colors: [], indices: [] }
  function sweep(batch, a, sides, sections, tint) {
    const dx = cos(a), dz = sin(a)
    sections.forEach(([x, y, r, width, thickness, brightness], j) => {
      const first = batch.points.length / 3
      for (let k = 0; k < sides; k++) {
        const u = k * tau / sides
        const v = x + width * cos(u)
        batch.points.push(dx * v + dz * r, y + thickness * sin(u), dx * r - dz * v)
        const light = brightness * (.8 + .26 * sin(u))
        batch.colors.push(tint.r * light, tint.g * light, tint.b * light)
        if (j === 0) continue
        const i = first + k
        const next = first + (k + 1) % sides
        if (sections[j - 1][3] > 0) batch.indices.push(i - sides, next - sides, i)
        if (width > 1e-7) batch.indices.push(next - sides, next, i)
      }
    })
  }
  function surface(batch, material) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(batch.points, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(batch.colors, 3))
    geometry.setIndex(batch.indices)
    geometry.computeVertexNormals()
    mesh(geometry, material)
  }

  const pine = [0x086052, 0x075349, 0x116653, 0x08554f, 0x147163].map(color)
  const ice = color(0xe1f1ff)
  for (let level = 0; level < 15; level++) {
    const height = .88 + 5.38 * (1 - (1 - level / 14) ** 1.16)
    const size = radius(height)
    const count = Math.max(5, Math.ceil(size * 9.6))
    const phase = random() * tau
    for (let branch = 0; branch < count; branch++) {
      const a = phase + tau * (branch + between(-.1, .1)) / count
      const f = Math.min(1, .22 + size * .58)
      const y = height + f * between(-.103, .105)
      const reach = size * between(.95, 1.04)
      const length = Math.min(reach, 1.25 * f)
      const w = Math.min(size * .44, f * between(.29, .42))
      const droop = Math.min(6.4 - y, f * between(.53, .84))
      const axis = u => reach - length * (1 - u)
      const rise = u => y + droop * ((1 - u) ** 2 - .13 * sin(PI * u))
      const curve = between(-.11, .11) * f
      const tint = pine[Math.floor(random() * pine.length)]
      sweep(foliage, a, 6, [
        [0, rise(0), axis(0), w * .65, .13 * f, .28],
        [0, rise(.32), axis(.32), w, .205 * f, .41],
        [curve * .4, rise(.67), axis(.67), w * .83, .18 * f, .68],
        [curve * .7, rise(.88), axis(.88), w * .4, .088 * f, 1],
        [curve, rise(1) + .084 * f, reach, 0, 0, 1.65],
      ], tint)

      // Upturned sprays fan out to either side of a central spine.
      for (let side = -1; side <= 1; side++) {
        const n = side ? 7 : 4
        for (let k = 0; k < n; k++) {
          const u = .19 + .61 * (k + random() * .62) / n
          const v = u + between(.18, .27)
          const spread = side * w * (1.73 - u) * between(.83, 1.1)
          const x = curve * u * u
          const h = rise(u) + (side ? 0 : .13 * f)
          const end = rise(v) + f * (side ? between(-.145, .075) : between(.075, .205))
          const width = w * between(.27, .46)
          const light = between(.82, 1.52)
          sweep(foliage, a, 4, [
            [x + .24 * spread, h, axis(u), width * .6, .069 * f, .33],
            [x + .54 * spread, .45 * h + .55 * end, axis(u * .55 + v * .45), width, .098 * f, light * .54],
            [x + .84 * spread, end - .05 * f, axis(.2 * u + .8 * v), width * .56, .059 * f, light],
            [x + spread, end, axis(v), 0, 0, light * 1.36],
          ], tint)
        }
      }
      if (random() < .72) {
        const x = w * between(-.52, .52)
        const width = w * between(.49, .95)
        const start = between(.15, .5)
        const end = between(.73, .97)
        const sections = []
        for (let i = 0; i <= 6; i++) {
          const u = start + (end - start) * i / 6
          const mound = Math.pow(sin(PI * i / 6), .48) * between(.81, 1.14)
          sections.push([x + curve * u * u, rise(u) + f * (.245 - .122 * u), axis(u),
            width * mound, .106 * f * mound, .54 + .38 * u])
        }
        sweep(snow, a, 7, sections, ice)
      }
    }
  }
  surface(foliage, new THREE.MeshLambertMaterial({ vertexColors: true }))
  surface(snow, new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x677f9b, shininess: 18 }))

  // Two strands with different scallop depths share the same anchor points.
  const lights = []
  const pearls = []
  const wire = []
  const bulbs = []
  const addBulb = (p, r) => {
    const c = color(random() > .7 ? 0xffedb5 : 0xffbf58)
    bulbs.push({ p, r, c: c.clone().multiplyScalar(3.2) })
    lights.push({ p, r: r * between(8, 14), c })
  }
  for (let i = 0; i <= 610; i++) {
    const u = i / 610
    const a = u * tau * 5.4 - 1.24
    const drop = .5 - .5 * cos(a * 6 + 1)
    const base = 1.38 + 4.78 * u
    const y = base - drop * (.4 - .27 * u)
    const p = polar(a, y, radius(y) + .045)
    wire.push(p)
    pearls.push({ p, r: (i % 5 === 0 ? .037 : .021) * (1 - .36 * u) })
    if (i % 4 === 0) {
      const h = base + (.16 - .09 * u) - .16 * drop
      addBulb(polar(a, h, radius(h) + between(.01, .08)), between(.026, .044) * (1 - .37 * u))
    }
  }
  const gold = new THREE.MeshBasicMaterial({ color: 0xf6ad47 })
  mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 380, .012, 4, false), gold)
  instances(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({
    color: color(0xffc162).multiplyScalar(1.4),
  }), pearls)
  for (let i = 0; i < 158; i++) {
    const h = .92 + 5.37 * (1 - Math.sqrt(random()))
    addBulb(polar(random() * tau, h, radius(h) + between(-.18, .065)), between(.018, .037))
  }
  const bulbMaterial = new THREE.MeshBasicMaterial()
  instances(new THREE.IcosahedronGeometry(1, 0), bulbMaterial, bulbs)

  const balls = []
  const caps = []
  const cords = []
  const palette = [0xf60c24, 0xb3072c, 0xff2721, 0xffae27, 0xffce57, 0xf7e5bd].map(color)
  for (let i = 0; i < 650 && balls.length < 84; i++) {
    const y = .81 + (1 - Math.sqrt(random())) * 5.28
    const r = between(.089, .197) * (1 - .073 * y)
    const p = polar(random() * tau, y, radius(y) + .21 * r)
    if (balls.some(b => b.p.distanceTo(p) < r + b.r + .32)) continue
    if (pearls.some(b => b.p.distanceTo(p) < r + .035)) continue
    // Keep the lowest branches clear of the tall presents at the sides.
    if (y - r < 1.04 && Math.abs(p.x) > 1.74 && p.z > 0) p.y = 1.04 + r
    const c = palette[Math.floor(random() * palette.length)]
    balls.push({ p, r, c })
    const hook = p.clone().add(new THREE.Vector3(0, r, 0))
    caps.push({ p: hook, r })
    const end = new THREE.Vector3(.85 * p.x, p.y + r + .22, .85 * p.z)
    cords.push(hook, end)
    if (random() < .5) {
      lights.push({ p: p.clone().addScaledVector(new THREE.Vector3(-.38, .49, .82), r),
        r: r * 2.24, c: color(0xffecd5) })
    }
  }
  crown.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cords),
    new THREE.LineBasicMaterial({ color: 0x825438, transparent: true, opacity: .58 })))
  instances(new THREE.CylinderGeometry(.21, .28, .37, 7), gold, caps)
  instances(new THREE.SphereGeometry(1, 14, 10), new THREE.ShaderMaterial({
    uniforms: { power },
    vertexShader: `
      varying vec3 tint, N, V;
      varying vec2 coords;
      void main(){
        vec4 pos = modelViewMatrix * instanceMatrix * vec4(position,1.);
        N = normalMatrix * normal;
        V = -pos.xyz;
        tint = instanceColor;
        coords = uv;
        gl_Position = projectionMatrix * pos;
      }
    `,
    // A painted reflection of the snow, night sky and glowing windows.
    fragmentShader: `
      uniform float power;
      varying vec3 tint, N, V;
      varying vec2 coords;
      void main(){
        vec3 n = normalize(N);
        vec3 v = normalize(V);
        vec3 r = reflect(-v, n);
        float rim = pow(1. - clamp(dot(n, v), 0., 1.), 3.);
        float spec = pow(max(dot(r,normalize(vec3(-.65,.75,.35))),0.),22.);
        float lamp = pow(max(dot(r,normalize(vec3(.85,.21,-.18))),0.),43.);
        float snow = 1. - smoothstep(-.71,-.29,r.y);
        vec3 base = tint;
        float band = abs(coords.y - .5);
        if(tint.g > .24 && band < .071 && (band > .054 || abs(fract(coords.x*12.)-.5) + band*7. < .24))
          base = vec3(1.4,.91,.35);
        vec3 col = base * (.28 + .81 * max(r.y,0.) + .38*snow + power*.44);
        col += vec3(.26,.37,.69) * rim + vec3(1.,.82,.46) * (spec*2.2 + lamp*1.36);
        col += vec3(.07,.075,.12) * snow;
        gl_FragColor = vec4(col,1.);
        #include <colorspace_fragment>
      }
    `,
  }), balls)

  const halo = new THREE.ShaderMaterial({
    uniforms: { time, power },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform float time, power;
      varying vec2 p;
      varying vec3 tint;
      varying float sparkle;
      void main(){
        p = uv * 2. - 1.;
        vec4 pos = modelViewMatrix * instanceMatrix[3];
        float seed = dot(instanceMatrix[3].xyz,vec3(71.,31.,59.));
        float twinkle = .5 + .5 * sin(seed + time*(1.4 + fract(seed)*2.));
        sparkle = pow(twinkle,16.) + power;
        tint = instanceColor * (.64 + .5*twinkle + power*1.1);
        pos.xy += position.xy * instanceMatrix[0].x * (1. + .5*power);
        pos.z += .046;
        gl_Position = projectionMatrix * pos;
      }
    `,
    fragmentShader: `
      varying vec2 p;
      varying vec3 tint;
      varying float sparkle;
      void main(){
        float d = length(p);
        float flare = exp(-37. * min(abs(p.x),abs(p.y))) * max(0.,1.-d);
        float halo = exp(-5.4*d) * .84 + flare * sparkle;
        gl_FragColor = vec4(tint * halo * (1. - smoothstep(.75,1.,d)),1.);
        #include <colorspace_fragment>
      }
    `,
  })
  instances(new THREE.PlaneGeometry(), halo, lights).renderOrder = 2

  addPresents()

  function addPresents() {
    const paper = [], satin = []
    const shadow = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `
        varying vec2 p;
        void main(){
          p = uv * 2. - 1.;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }
      `,
      fragmentShader: `
        varying vec2 p;
        void main(){
          gl_FragColor = vec4(.001,.006,.039,.73*(1.-smoothstep(.25,1.,length(p))));
          #include <colorspace_fragment>
        }
      `,
    })
    function shade(x, z, w, d, angle) {
      const plane = mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), shadow, group)
      plane.position.set(x, .015, z)
      plane.rotation.y = angle
      plane.renderOrder = -2
    }
    shade(0, 0, 6.35, 6.35, 0)

    function parcel(x, z, w, h, d, rotation, wrap, ribbon) {
      shade(x, z, w * 2.12, d * 2.24, rotation)
      function add(batch, geometry, tint) {
        geometry.rotateY(rotation).translate(x, -.012, z)
        const attribute = geometry.attributes.position
        const rgb = new Float32Array(attribute.count * 3)
        for (let i = 0; i < attribute.count; i++) tint.toArray(rgb, 3 * i)
        geometry.setAttribute('color', new THREE.BufferAttribute(rgb, 3))
        geometry.deleteAttribute('uv')
        batch.push(geometry.index ? geometry.toNonIndexed() : geometry)
      }
      function box(batch, width, height, depth, y, tint) {
        add(batch, new RoundedBoxGeometry(width, height, depth, 1, .018).translate(0, y, 0), color(tint))
      }
      const stripe = w * .126
      box(paper, w, h, d, h / 2, wrap)
      box(paper, w + .038, .13 * h, d + .038, .94 * h, wrap)
      if (wrap === red || wrap === blue) {
        const foil = color(ribbon)
        for (let row = 1; row < h * 6.6; row++) {
          for (let col = .08 + .065 * (row % 2); col < w - .035; col += .13) {
            const x = col - w / 2
            if (Math.abs(x) > stripe * .5 + .022) {
              add(paper, new THREE.CircleGeometry(.014, 4).translate(x, row * .12, d / 2 + .002), foil)
            }
          }
        }
      }
      box(satin, stripe, h + .015, d + .05, h / 2, ribbon)
      box(satin, w + .05, h + .021, stripe, h / 2, ribbon)
      box(satin, stripe * 1.2, stripe, stripe, h + .055, ribbon)

      // Pleated loops meet at the central knot.
      for (const side of [-1,1]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(.015, .057, 0),
          new THREE.Vector3(w * .178, .243 * w, -.015),
          new THREE.Vector3(w * .3, .172 * w, -.02),
          new THREE.Vector3(w * .233, .069 * w, 0),
          new THREE.Vector3(.015, .03, 0),
        ])
        const geometry = new THREE.PlaneGeometry(1, 1, 18, 2)
        const pos = geometry.attributes.position
        for (let i = 0; i <= 18; i++) {
          const point = curve.getPoint(i / 18)
          for (let j = -1; j <= 1; j++) {
            pos.setXYZ(i + (j + 1) * 19, side * point.x, h + point.y + .01 * Math.abs(j),
              (point.z + j * stripe * .63) * side)
          }
        }
        geometry.computeVertexNormals()
        add(satin, geometry.rotateY(.29), color(ribbon))
      }
    }
    const red = 0xe51234, champagne = 0xffcb62, blue = 0x036e84, ivory = 0xffefe0
    // A second row nestles under the boughs, behind the small parcels.
    parcel(-.91, .67, 1.08, .86, .8, .12, red, champagne)
    parcel(.22, .78, 1.05, .77, .85, -.09, champagne, red)
    parcel(1.15, .65, .74, .95, .72, .1, blue, ivory)
    parcel(-1.96, .79, .84, .83, .81, .23, red, champagne)
    parcel(-1.36, 1.74, .95, .45, .72, -.29, champagne, red)
    parcel(-.52, 1.67, .54, .72, .53, .15, blue, ivory)
    parcel(.16, 1.96, .69, .42, .63, -.16, red, champagne)
    parcel(.97, 1.72, .65, .69, .71, -.31, ivory, red)
    parcel(1.86, 1.28, .89, .51, .67, .22, red, champagne)
    parcel(2.12, .35, .71, .91, .73, -.34, blue, champagne)
    parcel(-2.35, 1.59, .56, .36, .47, .21, ivory, red)
    mesh(mergeGeometries(paper), new THREE.MeshPhongMaterial({
      vertexColors: true, specular: 0x997c7d, shininess: 24,
    }), group)
    mesh(mergeGeometries(satin), new THREE.MeshPhongMaterial({
      side: THREE.DoubleSide, vertexColors: true, specular: 0xffe798, shininess: 15,
    }), group)
  }

  return {
    group, crown,
    update(t, energy = 0) {
      time.value = t
      power.value = energy
      bulbMaterial.color.setScalar(1 + 2.6 * energy)
    },
  }
}
