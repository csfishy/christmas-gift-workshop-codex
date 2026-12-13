// Miniature Alpine village. Measurements are local to the chalet, lamp or tree
// being built. Batch each shape and material across the entire valley.
export function createVillage(T) {
  const group = new T.Group()
  group.name = 'Lantern valley'
  const pi = Math.PI
  let seed = 189701
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const pick = array => array[Math.floor(random() * array.length)]
  const lit = new T.MeshLambertMaterial()
  const luminous = new T.MeshBasicMaterial()
  const hdr = (color, power) => new T.Color(color).multiplyScalar(power)
  const snow = 0xe3efff, timber = 0x40223a, brass = 0xe69d42, iron = 0x162035
  const candle = hdr(0xffbf5a, 2.5), ivory = hdr(0xffdc8a, 4.0)
  const bulbs = [ivory, candle, hdr(0xff4e30, 2.9), hdr(0x8af8e0, 2.0)]

  function softMaterial(blend, opacity, exponent) {
    const size = 64
    const pixels = new Uint8Array(size * size * 4)
    for (let i = 0; i < size * size; ++i) {
      const r = Math.hypot(i % size - 31.5, Math.floor(i / size) - 31.5) / 31.5
      pixels.fill(255, i * 4, i * 4 + 3)
      pixels[i * 4 + 3] = 255 * Math.pow(Math.max(0, 1 - r ** 2), exponent)
    }
    const map = new T.DataTexture(pixels, size, size)
    map.magFilter = map.minFilter = T.LinearFilter
    map.needsUpdate = true
    return new T.MeshBasicMaterial({
      map, transparent: true, depthWrite: false, opacity, blending: blend,
      fog: blend === T.NormalBlending,
    })
  }

  const batches = []
  let frame = new T.Matrix4()
  const part = new T.Object3D()
  function local(x, y, z, yaw, scale, build) {
    const previous = frame
    frame = previous.clone().multiply(
      new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(scale, scale, scale)).setPosition(x, y, z)
    )
    build()
    frame = previous
  }
  function shape(geometry, material = lit, order = 0) {
    const entries = []
    batches.push(() => {
      if (!entries.length) return
      const mesh = new T.InstancedMesh(geometry, material, entries.length)
      entries.forEach(([matrix, color], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      })
      mesh.renderOrder = order
      group.add(mesh)
    })
    return (color, x, y, z, width, height, depth, rx = 0, ry = 0, rz = 0) => {
      part.position.set(x, y, z)
      part.scale.set(width, height, depth)
      part.rotation.set(rx, ry, rz)
      part.updateMatrix()
      entries.push([frame.clone().multiply(part.matrix), color.isColor ? color : new T.Color(color)])
    }
  }

  const cube = new T.BoxGeometry()
  const ball = new T.SphereGeometry(0.5, 9, 6)
  const drum = new T.CylinderGeometry(0.5, 0.5, 1, 12)
  const plane = new T.PlaneGeometry()
  const box = shape(cube)
  const light = shape(cube, luminous)
  const oval = shape(ball)
  const cylinder = shape(drum)
  const disk = shape(drum, luminous)
  const bead = shape(new T.IcosahedronGeometry(0.5), luminous)
  const cap = shape(new T.ConeGeometry(0.5, 1, 8))
  const ring = shape(new T.TorusGeometry(0.4, 0.1, 5, 16))
  const shadow = shape(plane, softMaterial(T.NormalBlending, 0.72, 1.5), 1)
  const glow = shape(plane, softMaterial(T.AdditiveBlending, 0.48, 4), 2)
  const front = new T.Shape()
  front.moveTo(-0.5, 0)
  front.lineTo(0.5, 0)
  front.lineTo(0, 1)
  front.closePath()
  const gable = shape(new T.ExtrudeGeometry(front, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5))
  const shade = (x, z, w, d) => shadow(0x101c48, x, 0.012, z, w, d, 1, -pi / 2)
  const pool = (x, z, w, d) => glow(0xff9840, x, 0.023, z, w, d, 1, -pi / 2)

  // Scalloped layers of branches. Each snow skirt follows the boughs below.
  function skirt(segments) {
    const p = [], indices = []
    for (let i = 0; i < segments; i++) {
      const a = 2 * pi * i / segments
      const r = (i % 2 ? 0.73 : 1) * (1 + 0.055 * Math.sin(a * 3))
      p.push(r * Math.sin(a), 0.5 * (1 - r), r * Math.cos(a))
      p.push(0.35 * Math.sin(a), 0.43, 0.35 * Math.cos(a))
      const k = 2 * i, j = 2 * ((i + 1) % segments)
      indices.push(k, j, k + 1, k + 1, j, j + 1, k + 1, j + 1, 2 * segments)
    }
    p.push(0, 1, 0)
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return shape(geometry)
  }
  const closePine = skirt(20), farPine = skirt(10)
  function pine(x, z, h, y = 0, detailed = false) {
    const branch = detailed ? closePine : farPine
    const radius = h * (0.18 + random() * 0.09)
    const green = pick([0x0e4648, 0x13535d, 0x104562, 0x0e3548])
    const white = pick([0xc7deef, 0xaec8e9, 0xe0efff])
    const layers = detailed ? 5 : 3
    if (detailed) {
      shade(x, z, radius * 4, radius * 3.2)
      cylinder(timber, x, y + h * 0.15, z, radius * 0.28, h * 0.4, radius * 0.28)
    }
    for (let i = 0; i < layers; i++) {
      const f = i / (layers - 1)
      const r = radius * (1 - 0.57 * f)
      const height = h * (0.48 - 0.11 * f)
      const base = y + h * ((detailed ? 0.105 : 0) + f * (detailed ? 0.525 : 0.63))
      const yaw = random() * pi
      branch(green, x, base, z, r, height, r, 0, yaw)
      branch(white, x, base + height * 0.115, z, r * 0.94, height * 0.91, r * 0.94, 0, yaw)
    }
  }

  const chimneys = []
  function windowPane(x, y, z, trim, detailed, color) {
    box(trim, x, y, z, 0.77, 1.04, 0.09)
    light(color, x, y, z + 0.049, 0.60, 0.84, 0.025)
    if (!detailed) return
    box(timber, x, y, z + 0.08, 0.056, 0.87, 0.048)
    box(timber, x, y + 0.05, z + 0.08, 0.62, 0.05, 0.05)
    box(trim, x, y - 0.50, z + 0.07, 0.94, 0.13, 0.24)
    oval(snow, x, y - 0.438, z + 0.13, 0.91, 0.11, 0.23)
    glow(0xff9833, x, y, z + 0.22, 2.45, 2.71, 1)
    pool(x, z + 0.72, 2.0, 3.5)
  }

  function chalet(x, z, scale, yaw, walls, trim, detailed = false) {
    local(x, 0, z, yaw, scale, () => {
      const depth = 3.34
      const angle = 0.73
      const eaves = 2.29, peak = eaves + 1.84 * Math.tan(angle)
      const fire = pick([candle, hdr(0xffad48, 2.0), hdr(0xffd07b, 1.85)])
      shade(0, 0, 8.9, 7.6)
      box(walls, 0, eaves / 2 - 0.05, 0, 3.68, eaves + 0.1, depth)
      gable(walls, 0, eaves, 0, 3.68, peak - eaves, depth)
      box(trim, 0, eaves, 0, 3.84, 0.19, depth + 0.16)
      box(trim, 0, 0.12, 0, 3.83, 0.31, depth + 0.14)
      for (const side of [-1, 1]) {
        const pitch = -side * angle
        const half = 1.09, roofY = peak - half * Math.tan(angle)
        const length = half * 2 / Math.cos(angle)
        box(trim, half * side, roofY, 0, length, 0.22, 4.06, 0, 0, pitch)
        box(snow, half * side, roofY + 0.224, 0, length + 0.09, 0.22, 4.14, 0, 0, pitch)
        cylinder(snow, 2.22 * side, 2.19, 0, 0.23, 4.18, 0.23, pi / 2)
        box(trim, 1.75 * side, 1.16, 1.66, 0.17, 2.35, 0.16)
        windowPane(side * 1.17, 1.12, 1.69, trim, detailed, fire)
        local(side * 1.85, 0, 0, side * pi / 2, 1, () => {
          windowPane(-0.84, 1.14, 0, trim, detailed, fire)
          windowPane(0.84, 1.14, 0, trim, detailed, fire)
        })
        if (!detailed) continue
        box(trim, 0.53 * side, 1.17, 1.67, 0.115, 2.28, 0.12)
        box(trim, 0.88 * side, 2.71, 1.68, 0.11, 0.91, 0.09)
        box(trim, 1.245 * side, 2.57, 1.68, 0.084, 0.78, 0.09, 0, 0, -pitch)
        // Eaves hung with warm bulbs and little drops of ice.
        for (let i = 0; i < 12; i++) {
          const u = 0.085 + i * 0.189
          const y = peak - u * Math.tan(angle)
          bead(i % 3 ? ivory : pick(bulbs), side * u, y - 0.14, 2.065, 0.079, 0.095, 0.079)
          if (random() < 0.67) {
            const drop = 0.11 + random() * 0.27
            cap(snow, side * u, y + 0.16 - drop / 2, 2.085, 0.10, drop, 0.1, pi)
          }
        }
      }
      cylinder(snow, 0, peak + 0.235, 0, 0.34, 4.19, 0.34, pi / 2)
      disk(fire, 0, 2.952, 1.715, 0.652, 0.05, 0.652, pi / 2)
      ring(trim, 0, 2.952, 1.72, 0.831, 0.831, 0.88)
      box(trim, 0, 2.952, 1.78, 0.05, 0.644, 0.065)
      box(trim, 0, 2.952, 1.78, 0.644, 0.05, 0.065)
      box(trim, 0, 0.96, 1.701, 0.942, 1.94, 0.14)
      box(0x8c3842, 0, 0.906, 1.78, 0.734, 1.83, 0.08)
      light(fire, 0, 1.48, 1.831, 0.52, 0.3, 0.034)
      if (detailed) {
        ring(0x0d654a, 0, 1.0, 1.865, 0.435, 0.435, 0.6)
        bead(0xf02e20, 0, 1.166, 1.924, 0.145, 0.113, 0.12)
        oval(brass, 0.28, 0.793, 1.874, 0.107, 0.107, 0.107)
        box(snow, 0, 0.08, 2.02, 1.12, 0.17, 0.42)
        for (let i = 0; i < 33; i++) {
          const x = i / 32 * 3.48 - 1.74
          const y = 2.23 - 0.18 * Math.abs(Math.sin(pi * x / 1.74))
          oval(0x115047, x, y, 1.852, 0.22, 0.18, 0.18)
          if (i % 2) bead(pick(bulbs), x, y - 0.049, 1.946, 0.087, 0.087, 0.087)
        }
        glow(0xff7821, 0, 2.96, 1.84, 2.05, 2.05, 1)
      }
      const flue = x < 0 ? -1.052 : 1.052
      box(0x844040, flue, 3.684, -0.66, 0.53, 1.47, 0.56)
      box(trim, flue, 4.335, -0.66, 0.639, 0.185, 0.66)
      oval(snow, flue, 4.445, -0.66, 0.88, 0.26, 0.84)
      if (detailed) chimneys.push(new T.Vector3(flue, 4.52, -0.66).applyMatrix4(frame))
    })
  }

  function steeple(x, z) {
    local(x, 0, z, -0.41, 1, () => {
      const stone = 0xedd0aa, copper = 0x12576b
      shade(0, -1, 9, 10)
      box(stone, 0, 1.63, -2.89, 4.63, 3.34, 6.7)
      gable(stone, 0, 3.3, -2.89, 4.63, 2.31, 6.7)
      for (const s of [-1, 1]) {
        box(snow, s * 1.26, 4.47, -2.89, 3.62, 0.26, 7.08, 0, 0, -s * pi / 4)
        for (let k = 0; k < 4; k++) {
          light(candle, s * 2.32, 1.68, -k * 1.53 - 0.6, 0.06, 1.51, 0.55)
        }
      }
      box(stone, 0, 3.15, 0.45, 2.07, 6.36, 2.12)
      box(copper, 0, 5.011, 0.45, 2.27, 0.195, 2.29)
      for (let i = 0; i < 4; i++) local(0, 0, 0.45, i * pi / 2, 1, () => {
        disk(ivory, 0, 4.2, 1.11, 1.1, 0.06, 1.1, pi / 2)
        ring(brass, 0, 4.2, 1.12, 1.31, 1.31, 0.5)
        box(iron, 0, 4.39, 1.18, 0.064, 0.43, 0.04)
        box(iron, -0.1, 4.26, 1.184, 0.067, 0.27, 0.04, 0, 0, pi / 3)
        for (const dx of [-0.48, 0, 0.48]) light(candle, dx, 5.787, 1.076, 0.263, 0.859, 0.05)
      })
      box(snow, 0, 6.37, 0.45, 2.6, 0.25, 2.6)
      cap(copper, 0, 7.947, 0.45, 2.93, 3.29, 2.93, 0, pi / 8)
      cap(snow, 0, 8.21, 0.45, 2.66, 3.17, 2.66, 0, pi / 8)
      bead(ivory, 0, 9.86, 0.45, 0.32, 0.32, 0.32)
      light(ivory, 0, 10.24, 0.45, 0.076, 0.88, 0.076)
      light(ivory, 0, 10.373, 0.45, 0.54, 0.08, 0.08)
    })
  }

  function lantern(x, z, size) {
    local(x, 0, z, 0, size, () => {
      shade(0, 0, 1.33, 1.05)
      pool(0, 0.04, 4.43, 4.21)
      cylinder(iron, 0, 0.931, 0, 0.104, 1.86, 0.104)
      cylinder(iron, 0, 0.256, 0, 0.21, 0.527, 0.21)
      for (const y of [0.52, 1.6, 1.747]) cylinder(brass, 0, y, 0, 0.163, 0.07, 0.163)
      cylinder(iron, 0, 1.852, 0, 0.422, 0.125, 0.422)
      disk(ivory, 0, 2.115, 0, 0.324, 0.45, 0.324)
      for (let j = 0; j < 4; j++) {
        const a = (j + 0.5) * pi / 2
        cylinder(iron, 0.179 * Math.cos(a), 2.11, 0.179 * Math.sin(a), 0.037, 0.506, 0.037)
      }
      cap(iron, 0, 2.466, 0, 0.588, 0.32, 0.588)
      cap(snow, 0, 2.539, 0, 0.569, 0.324, 0.569)
      oval(brass, 0, 2.713, 0, 0.124, 0.155, 0.124)
      glow(0xff9a32, 0, 2.15, 0.225, 2.38, 2.38, 1, 0, -Math.atan2(x, 14 - z))
      if (z < -6) return
      ring(0x16664d, 0, 1.41, 0.081, 0.53, 0.53, 0.87)
      for (const s of [-1, 1]) {
        oval(0xe32339, s * 0.085, 1.567, 0.183, 0.171, 0.13, 0.113, 0, 0, s * 0.42)
        box(0xcf122d, s * 0.081, 1.452, 0.194, 0.089, 0.24, 0.053, 0, 0, s * 0.467)
      }
      bead(candle, 0, 1.546, 0.259, 0.084, 0.082, 0.083)
    })
  }

  function fence(x, z, yaw) {
    local(x, 0, z, yaw, 1, () => {
      shade(0, 0, 5.33, 1.41)
      for (const y of [0.28, 0.711]) box(0x793e34, 0, y, 0, 4.06, 0.138, 0.11)
      box(snow, 0, 0.832, 0, 4.08, 0.108, 0.19)
      for (const dx of [-2, 0, 2]) {
        box(0x623038, dx, 0.485, 0, 0.174, 0.999, 0.18)
        oval(snow, dx, 1.022, 0, 0.32, 0.206, 0.32)
      }
      for (let i = 0; i < 33; i++) {
        const x = (i - 16) / 8
        const y = 0.78 - 0.258 * Math.abs(Math.sin(pi * x / 2))
        oval(0x115347, x, y, 0.126, 0.232, 0.207, 0.172)
        if (i % 2 === 0) bead(i % 4 ? pick(bulbs) : candle, x, y - 0.033, 0.206, 0.083, 0.083, 0.083)
      }
    })
  }

  // The central aisle remains open for the camera's ascent. Stagger rooftops
  // and tree lines so that the same street reads from above and at eye level.
  const paints = [0x984545, 0xd69662, 0xe6b188, 0xc9664c, 0x6c99ad]
  const beams = [timber, 0x173958, 0x56243a, 0x164051]
  chalet(-4.83, -5.83, 1.128, 0.168, 0xb34739, timber, true)
  chalet(4.84, -4.73, 0.966, -0.249, 0xeeb37a, 0x164252, true)
  steeple(4.48, -18.42)
  for (const s of [-1, 1]) {
    lantern(s * 2.74, 0.23, 1)
    for (let j = 1; j < 6; j++) lantern(s * 2.995, -j * 5.78 - 1.2, 1.0)
    fence(s * 5.65, 1.908, -s * 0.448)
    fence(s * 5.96, 5.49, -s * 0.34)
    pine(s * 3.79, 1.435, s === 1 ? 1.76 : 2.3, 0, true)
    pine(s * 5.87, -1.164, s === 1 ? 4.62 : 5.426, 0, true)
    pine(s * 7.21, 3.007, 6.73, 0, true)
    pine(s * 6.12, 4.866, 2.993, 0, true)
    pine(s * 3.582, -8.336, 3.801, 0, true)
    pine(s * 6.377, -9.022, 5.67, 0, true)
    pine(s * 7.826, -6.111, 7.35, 0, true)
    chalet(s * 10.18, -1.77, 1.42, -s * 0.437, pick(paints), pick(beams), true)
    for (let j = 0; j < 4; j++) {
      if (s === 1 && (j === 1 || j === 2)) continue
      chalet(s * (5.27 + random()), -12.27 - j * 6.296, 0.953 + random() * 0.416,
        -s * (0.382 + random() * 0.53), pick(paints), pick(beams), j === 0)
    }
    for (let j = 0; j < 4; j++) {
      chalet(s * (11.636 + random()), -9.556 - j * 7.01, 1 + random() * 0.278,
        -s * random(), pick(paints), pick(beams))
      pine(s * 8.76, -12.604 - j * 6.557, 3.85 + random() * 3.713, 0, true)
      pine(s * 10.48, -12.68 - j * 6.57, 3.55 + random() * 1.66, 0, true)
    }
    for (let j = 0; j < 28; j++) {
      oval(snow, s * (3.88 + random() * 2.23), -0.079, 5.4 - random() * 9,
        0.624 + random() * 2.29, 0.35 + random() * 0.55, 0.98 + random())
    }
    // Snowy hills behind the village, with trees planted on their surfaces.
    for (let k = 0; k < 4; k++) {
      const cx = s * (k === 3 ? 8.96 : 25.06), cz = k === 3 ? -46.83 : -4.73 - k * 14.95
      const height = 2.54 + 2.795 * random()
      oval(0xc1d4ed, cx, -0.791, cz, 22.96, height * 2, 19.68)
      for (let j = 0; j < 34; j++) {
        const r = Math.sqrt(random()) * 0.964, a = j * 2.39996
        const x = cx + r * Math.sin(a) * 11.29
        const z = cz + r * Math.cos(a) * 9.648
        const y = Math.max(0, height * Math.sqrt(1 - r * r) - 1.51)
        pine(x, z, 2.28 + random() ** 2 * 6.45, y)
      }
    }
  }

  for (const build of batches) build()

  // A ribbon of smoke expands and dissolves above each nearby chimney.
  const count = 13
  const smoke = new T.InstancedMesh(plane,
    softMaterial(T.NormalBlending, 0.104, 2.2), count * chimneys.length)
  smoke.material.color.set(0xc2d6ff)
  smoke.frustumCulled = false
  smoke.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(smoke)
  function update(t) {
    chimneys.forEach((p, i) => {
      for (let j = 0; j < count; j++) {
        const u = (t * 0.188 + i * 0.209 + j / count) % 1
        const width = (0.476 + 1.65 * u) * Math.min(1, 4.2 * (1 - u))
        const drift = u * (1.46 * u + 0.371 * Math.sin(t * 1.3 + i - 6.5 * u))
        part.position.set(p.x + drift, p.y + u * 2.965, p.z - 0.15 * u)
        part.rotation.set(-0.39, Math.atan2(-p.x, 14 - p.z), 0)
        part.scale.set(width, width * 1.376, 1)
        part.updateMatrix()
        smoke.setMatrixAt(i * count + j, part.matrix)
      }
    })
    smoke.instanceMatrix.needsUpdate = true
  }
  update(0)
  return { group, update }
}
