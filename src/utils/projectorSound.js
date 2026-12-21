// The noise of a slide projector, synthesised – no audio files. Only loaded when somebody asks for it.

const HUM = 0.022
const CLACK = 0.5

/** `ctx`: an AudioContext, already started by the tap that asked for the sound */
export function createProjectorSound(ctx) {
  const out = ctx.createGain()
  out.connect(ctx.destination)

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1

  function burst(at, { frequency, q, length, level }) {
    const source = ctx.createBufferSource()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    source.buffer = noise
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = q
    gain.gain.setValueAtTime(level, at)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    source.connect(filter).connect(gain).connect(out)
    source.start(at, Math.random(), length)
  }

  // the fan: filtered noise plus a trace of 50 Hz mains
  const fan = ctx.createBufferSource()
  const lowpass = ctx.createBiquadFilter()
  const mains = ctx.createOscillator()
  const mainsGain = ctx.createGain()
  const hum = ctx.createGain()
  fan.buffer = noise
  fan.loop = true
  lowpass.type = 'lowpass'
  lowpass.frequency.value = 480
  mains.frequency.value = 100
  mainsGain.gain.value = 0.25
  hum.gain.value = 0
  fan.connect(lowpass).connect(hum)
  mains.connect(mainsGain).connect(hum)
  hum.connect(out)
  fan.start()
  mains.start()
  let rest = 0

  return {
    /** Slide out (tick), slide in (CLACK) */
    clack() {
      const now = ctx.currentTime + 0.01
      burst(now, { frequency: 2600, q: 1.2, length: 0.035, level: CLACK * 0.5 })
      burst(now + 0.2, { frequency: 1500, q: 0.9, length: 0.06, level: CLACK })
      burst(now + 0.21, { frequency: 240, q: 2.5, length: 0.12, level: CLACK * 1.4 })
      burst(now + 0.29, { frequency: 3200, q: 2, length: 0.025, level: CLACK * 0.25 })
    },
    fan(on) {
      clearTimeout(rest)
      if (on) ctx.resume()
      // once it has faded out: a running context costs battery even when it is silent
      else rest = setTimeout(() => ctx.suspend(), 1500)
      hum.gain.setTargetAtTime(on ? HUM : 0, ctx.currentTime, 0.25)
    },
    stop() {
      clearTimeout(rest)
      ctx.close()
    },
  }
}
