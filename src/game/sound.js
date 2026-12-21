// A few synthesised noises: edges on snow, wind, cowbells. Off until somebody asks for it.

export function createSound() {
  let audio = null
  let out = null
  let edge = null
  let wind = null
  let on = false

  function open() {
    if (audio) return
    const Context = window.AudioContext ?? window.webkitAudioContext
    if (!Context) return
    audio = new Context()
    out = audio.createGain()
    out.gain.value = 0.5
    out.connect(audio.destination)

    const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const loop = (type, frequency, q) => {
      const source = audio.createBufferSource()
      source.buffer = noise
      source.loop = true
      const filter = audio.createBiquadFilter()
      filter.type = type
      filter.frequency.value = frequency
      filter.Q.value = q
      const gain = audio.createGain()
      gain.gain.value = 0
      source.connect(filter).connect(gain).connect(out)
      source.start()
      return { filter, gain: gain.gain }
    }
    edge = loop('bandpass', 2400, 0.8)
    wind = loop('lowpass', 420, 0.5)
  }

  function tone(type, from, to, length, volume, delay = 0) {
    const t = audio.currentTime + delay
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(from, t)
    oscillator.frequency.exponentialRampToValueAtTime(to, t + length)
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.0008, t + length)
    oscillator.connect(gain).connect(out)
    oscillator.start(t)
    oscillator.stop(t + length + 0.02)
  }

  /** Two detuned squares: what every drum machine calls a cowbell and every cow would not. */
  function bell(delay = 0, pitch = 1) {
    tone('square', 545 * pitch, 540 * pitch, 0.32, 0.11, delay)
    tone('square', 812 * pitch, 806 * pitch, 0.26, 0.09, delay)
  }

  const VOICES = {
    can: (e) => tone('triangle', 900 + e.value * 9, 1500 + e.value * 9, 0.11, 0.22),
    beer: () => {
      tone('triangle', 660, 990, 0.12, 0.25)
      tone('triangle', 990, 1480, 0.18, 0.22, 0.09)
    },
    beanie: () =>
      [1, 1.26, 1.5].forEach((p, i) => tone('triangle', 560 * p, 570 * p, 0.2, 0.22, i * 0.08)),
    gate: () => tone('square', 1250, 1250, 0.05, 0.07),
    pole: () => tone('square', 210, 170, 0.09, 0.14),
    near: () => tone('sine', 320, 760, 0.16, 0.16),
    slalom: () => [0, 0.11, 0.22].forEach((d) => bell(d)),
    gnome: () => tone('square', 480, 250, 0.13, 0.08),
    gnomes: () => [0, 0.11, 0.22, 0.33].forEach((d) => bell(d, 1.12)),
    gnomehit: () => tone('square', 300, 140, 0.2, 0.12),
    jump: () => tone('sine', 220, 620, 0.35, 0.2),
    spin: () => tone('triangle', 500, 1400, 0.28, 0.2),
    land: () => tone('sine', 130, 48, 0.2, 0.5),
    crash: () => {
      tone('sine', 170, 38, 0.4, 0.7)
      tone('sawtooth', 120, 50, 0.25, 0.2)
    },
    saved: () => tone('sine', 200, 500, 0.3, 0.3),
    lift: () => [0, 0.15].forEach((d) => tone('sawtooth', 392, 390, 0.12, 0.13, d)),
    finish: () =>
      [0, 0.12, 0.24, 0.4, 0.52, 0.64, 0.8].forEach((d, i) => bell(d, i % 2 ? 1 : 0.84)),
  }

  return {
    set(value) {
      on = value
      if (on) open()
      if (!audio) return
      if (on) audio.resume()
      else audio.suspend()
    },
    event(event) {
      if (on && audio) VOICES[event.type]?.(event)
    },
    count(n) {
      if (on && audio) tone('square', n ? 440 : 880, n ? 440 : 880, n ? 0.12 : 0.4, 0.12)
    },
    /** Continuous noises, called with every HUD update. */
    motion(state, moving) {
      if (!on || !audio) return
      const t = audio.currentTime
      const speed = moving ? state.speed / 600 : 0
      const grounded = state.z <= 0 && state.mode !== 'lift'
      const bite = moving && grounded ? 0.02 + state.skid * 0.2 + (state.brake ? 0.12 : 0) : 0
      edge.gain.setTargetAtTime(bite * Math.min(1, speed * 1.4), t, 0.05)
      edge.filter.frequency.setTargetAtTime(1700 + speed * 1900, t, 0.08)
      wind.gain.setTargetAtTime(speed * speed * 0.16, t, 0.15)
    },
    quiet() {
      if (!audio) return
      edge.gain.setTargetAtTime(0, audio.currentTime, 0.03)
      wind.gain.setTargetAtTime(0, audio.currentTime, 0.03)
    },
    destroy() {
      audio?.close()
      audio = null
    },
  }
}
