// Six eighth notes to a bar. The star reaches the top of its arc on bar 13.
const beat = 0.25
const bar = beat * 6
const hz = midi => 440 * 2 ** ((midi - 69) / 12)
const pentatonic = [74, 76, 78, 81, 83, 86, 88, 90, 93, 95]

// Each line holds the bass, the inner voices, and the music-box part.
// Empty beats let the struck notes ring into one another.
const flight = [
  [38, [57, 62, 66, 69], [69, 0, 74, 78, 0, 76]],
  [37, [57, 61, 64, 69], [76, 0, 73, 69]],
  [35, [54, 59, 62, 69], [66, 0, 71, 74, 0, 78]],
  [31, [55, 59, 62, 69], [81, 0, 0, 79, 78, 74]],
  [40, [55, 59, 64, 67], [71, 0, 76, 79, 0, 83]],
  [42, [54, 57, 62, 69], [81, 0, 78, 74, 0, 76]],
  [43, [55, 59, 62, 69], [79, 78, 74, 71, 74, 79]],
  [45, [52, 57, 61, 69], [81, 0, 0, 76, 0, 73]],
  [35, [54, 59, 62, 66], [74, 0, 78, 83, 0, 81]],
  [33, [52, 57, 61, 69], [81, 0, 76, 73, 76, 81]],
  [31, [55, 59, 62, 69], [83, 0, 81, 79, 78, 74]],
  [33, [52, 57, 62, 69], [76, 0, 0, 0, 0, 81]],
]
const snowfall = [
  [38, [54, 57, 62, 64], [86, 0, 0, 81, 0, 78]],
  [42, [54, 57, 62, 69], [76, 0, 74]],
  [43, [55, 59, 62, 69], [71, 0, 74, 81]],
  [33, [52, 57, 62, 69], [76]],
  [35, [54, 59, 62, 69], [78, 0, 0, 74, 0, 71]],
  [31, [55, 59, 62, 67], [69, 0, 0, 67]],
  [38, [54, 57, 62, 64], [66, 0, 69, 74, 0, 76]],
  [33, [52, 57, 61, 69], [73, 0, 0, 69]],
]

export function createMusic() {
  let ctx, mix, master, bow, snow, bells, score, timer
  let muted = false
  let flying = false
  let measure = 0
  let next = 0
  let lastChime = -1

  function gain(destination, level) {
    const node = ctx.createGain()
    node.gain.value = level
    node.connect(destination)
    return node
  }

  function init() {
    const Audio = window.AudioContext || window.webkitAudioContext
    if (!Audio) return
    try {
      ctx = new Audio()
    } catch {
      return // Keep the card playable when a webview denies audio output.
    }
    master = gain(ctx.destination, muted ? 0 : 1)
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.knee.value = 10
    limiter.ratio.value = 4
    limiter.connect(master)
    mix = gain(limiter, 0.94)

    // A dark stereo hall. Diffuse reflections start shortly after the direct sound.
    const hall = ctx.createConvolver()
    snow = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 2.9), ctx.sampleRate)
    for (let channel = 0; channel < 2; ++channel) {
      const data = snow.getChannelData(channel)
      let filtered = 0
      for (let i = Math.ceil(ctx.sampleRate * 0.025); i < data.length; ++i) {
        filtered = 0.67 * filtered + Math.random() - 0.5
        data[i] = filtered * (1 - i / data.length) ** 4
      }
    }
    hall.buffer = snow
    mix.connect(hall).connect(gain(limiter, 0.31))

    const harmonics = new Float32Array([0, 1, 0.54, 0.28, 0.17, 0.09, 0.068, 0.04, 0.03])
    bow = ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics)

    // A cluster of small jingles, struck a few milliseconds apart.
    bells = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.26), ctx.sampleRate)
    const data = bells.getChannelData(0)
    for (const frequency of [2230, 2782, 3490, 3701, 4495, 5381, 6720]) {
      const delay = Math.random() * 0.038
      for (let i = Math.ceil(delay * ctx.sampleRate); i < data.length; ++i) {
        const t = i / ctx.sampleRate - delay
        data[i] += (Math.sin(2 * Math.PI * frequency * t) + Math.random() - 0.5)
          * 0.16 * Math.exp(-26 * t)
      }
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) ctx.suspend()
      else ctx.resume()
    })
  }

  function pan(bus, position) {
    if (!ctx.createStereoPanner) return bus
    const node = ctx.createStereoPanner()
    node.pan.value = position
    node.connect(bus)
    return node
  }

  function tone(bus, t, frequency, volume, attack, length, strings = false) {
    const osc = ctx.createOscillator()
    const level = gain(bus, 0)
    osc.frequency.value = frequency
    level.gain.setValueAtTime(0, t)
    level.gain.linearRampToValueAtTime(volume, t + attack)
    if (strings) {
      osc.setPeriodicWave(bow)
      level.gain.linearRampToValueAtTime(volume * 0.78, t + length * 0.68)
      level.gain.linearRampToValueAtTime(0, t + length)
    } else {
      level.gain.exponentialRampToValueAtTime(0.00001, t + length)
    }
    osc.connect(level)
    osc.start(t)
    osc.stop(t + length)
    return osc
  }

  function celesta(bus, t, note, velocity, position) {
    const output = pan(bus, position)
    const f = hz(note)
    const v = velocity * Math.min(1, 800 / f)
    tone(output, t, f, v, 0.008, 3.6)
    tone(output, t, f * 2.006, v * 0.29, 0.003, 1.6)
    tone(output, t, f * 4.16, v * 0.10, 0.002, 0.59)
  }

  function sweep(t, duration, amplitude) {
    const air = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(145, t)
    filter.frequency.exponentialRampToValueAtTime(3200, t + duration)
    air.buffer = snow
    air.loop = true
    const envelope = gain(score, 0)
    envelope.gain.setValueAtTime(0, t)
    envelope.gain.linearRampToValueAtTime(amplitude, t + duration * 0.81)
    envelope.gain.linearRampToValueAtTime(0, t + duration)
    air.connect(filter).connect(envelope)
    air.start(t)
    air.stop(t + duration)
  }

  function playBar(t, index) {
    const rising = flying && index < flight.length
    const arrival = flying && index === flight.length
    const verse = index - (flying ? flight.length : 0)
    const [bass, chord, melody] = rising ? flight[index] : snowfall[verse % snowfall.length]
    const interlude = !rising && Math.floor(verse / snowfall.length) % 2 === 1
    const power = rising ? 0.59 + 0.04 * index : arrival ? 1.24 : interlude ? 0.38 : 0.50
    const intensity = rising && index >= 4

    // Two string desks tuned just apart, and the cello under both.
    for (const side of [-1, 1]) {
      const desk = pan(score, side * 0.50)
      chord.forEach((note, i) => {
        tone(desk, t + 0.014 * i, hz(note) * (1 + side * 0.0024), power * 0.049,
          arrival ? 0.18 : 0.53, 2.12, true)
      })
    }
    tone(score, t, hz(bass), power * 0.16, 0.12, 1.95, true)
    if ((rising && index % 4 === 0) || arrival) {
      const hit = tone(score, t, 132, arrival ? 0.25 : 0.15, 0.012, 2.6)
      hit.frequency.setValueAtTime(132, t)
      hit.frequency.exponentialRampToValueAtTime(hz(bass - 5), t + 0.14)
    }

    const harp = [bass + 12, chord[0], chord[2], chord[3], chord[2], chord[1]]
    harp.forEach((note, i) => {
      if (!rising && (i === 1 || i > 3)) return
      const at = t + beat * i + (i % 3 ? 0.014 : 0)
      const output = pan(score, (i - 2) * 0.17)
      tone(output, at, hz(note), power * 0.094, 0.009, 1.8)
      tone(output, at, hz(note) * 2, power * 0.032, 0.006, 0.93)
      if (intensity) {
        const jingle = ctx.createBufferSource()
        jingle.buffer = bells
        jingle.playbackRate.value = 0.94 + Math.random() * 0.12
        jingle.connect(gain(output, i % 3 ? 0.032 : 0.076))
        jingle.start(at)
      }
    })
    melody.forEach((note, i) => {
      if (!note || (interlude && i > 0)) return
      const volume = (0.079 + 0.076 * power) * (i % 3 ? 0.73 : 1)
      if (interlude) {
        celesta(score, t + beat * 3, note + 12, volume * 0.65, 0.38)
        return
      }
      celesta(score, t + beat * i, note, volume, -0.1)
      if (intensity || arrival) {
        // Bow a single legato line beneath the ringing keys.
        const following = melody.findIndex((key, j) => key && j > i)
        const sustain = ((following < 0 ? 6 : following) - i) * beat
        tone(score, t + beat * i, hz(note - 12), volume * 0.66, 0.095, sustain + 0.14, true)
      }
    })
    if (rising && (index === 0 || index === 11)) {
      sweep(t, 1.7, 0.18)
      pentatonic.forEach((note, i) => {
        celesta(score, t + 0.10 + i * (index ? 0.136 : 0.066), note, 0.060, i * 0.14 - 0.6)
      })
    }
    if (arrival) {
      for (const [i, note] of [62, 69, 74, 78, 81, 86, 90, 93, 98].entries()) {
        celesta(score, t + i * 0.051, note, 0.092, 0.6 - i * 0.15)
      }
    }
  }

  function tick() {
    if (ctx.state !== 'running') return
    const now = ctx.currentTime
    if (next < now - bar) next = now + 0.02
    if (next < now + 0.25) {
      playBar(Math.max(now, next), measure++)
      next += bar
    }
  }

  function cue(journey) {
    flying = journey
    if (!ctx) return
    const now = ctx.currentTime
    if (score) {
      const old = score
      old.gain.setTargetAtTime(0, now, 0.09)
      setTimeout(() => old.disconnect(), 700)
    }
    score = gain(mix, 1)
    measure = 0
    next = now + 0.035
    tick()
    timer ??= setInterval(tick, 80)
  }

  function start() {
    if (!ctx) init()
    if (!ctx) return
    if (ctx.state !== 'running') ctx.resume()
    if (!score) cue(flying)
  }

  return {
    start,
    pause(hidden) {
      if (!ctx) return
      if (hidden) ctx.suspend()
      else ctx.resume()
    },
    launch() { cue(true) },
    reset() { cue(false) },
    toggleMute() {
      muted = !muted
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.025)
      return muted
    },
    chime(pitchIndex = 0) {
      if (!ctx || muted || ctx.currentTime - lastChime < 0.07) return
      lastChime = ctx.currentTime
      const i = Math.abs(Math.floor(pitchIndex)) % pentatonic.length
      celesta(mix, lastChime + 0.01, pentatonic[i], 0.16, i * 0.09 - 0.4)
    },
    setProgress(progress) {
      // Gently match the downbeat to the animation on slower devices.
      if (!ctx || !flying || !measure || measure > flight.length || ctx.state !== 'running') return
      const target = ctx.currentTime - progress * 22 + measure * bar
      if (Math.abs(next - target) > 0.10) next += (target - next) * 0.025
    },
  }
}
