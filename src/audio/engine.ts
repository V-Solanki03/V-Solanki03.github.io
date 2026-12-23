import { useSyncExternalStore } from 'react'
import { site } from '@/config/site'
import { clamp } from '@/lib/math'
import { load, save } from '@/lib/storage'

/**
 * Every sound on the site is synthesised here, live. There are no audio files,
 * so there is nothing to license and nothing to download.
 *
 * The bars are played like a marimba: every movement on the page is a mallet
 * on one five-note scale, so nothing a visitor does can sound wrong.
 *
 * master <- music bus (pads, mallets, sub, air)
 *        <- effects bus
 *        <- one shared reverb
 */
type AudioState = { on: boolean; volume: number }

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

/** Four slow chords around F. Low note first. */
const CHORDS = [
  [41, 57, 60, 65, 67, 72],
  [38, 57, 60, 65, 69, 72],
  [34, 58, 62, 65, 69, 74],
  [36, 55, 60, 64, 67, 74],
]
/** F, G, A, C, D: fits over all four. */
const scale = (step: number) => 53 + 12 * Math.floor(step / 5) + [0, 2, 4, 7, 9][((step % 5) + 5) % 5]
/** Length of one beat of the background pattern, in seconds. */
const BEAT = 0.375
const CHORD_SECONDS = 9

class AudioEngine {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private music!: GainNode
  private fx!: GainNode
  private wet!: GainNode
  private filter!: BiquadFilterNode
  private noise!: AudioBuffer
  private meter!: AnalyserNode
  private timer = 0
  private nextChord = 0
  private nextNote = 0
  private step = 0
  private chord = CHORDS[0]
  private bright = 0.2
  private lastHover = 0
  private lastRun = 0
  private where = 0
  private listeners = new Set<() => void>()
  state: AudioState = { on: false, volume: load('volume', site.audio.volume) }

  subscribe = (l: () => void) => {
    this.listeners.add(l)
    return () => {
      this.listeners.delete(l)
    }
  }
  private set(patch: Partial<AudioState>) {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((l) => l())
  }

  private build() {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return false
    const ctx = (this.ctx = new Ctor())
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.ratio.value = 6
    this.meter = ctx.createAnalyser()
    this.meter.fftSize = 512
    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(limiter).connect(this.meter).connect(ctx.destination)

    const reverb = ctx.createConvolver()
    reverb.buffer = this.hall(ctx, 4.2)
    this.wet = ctx.createGain()
    this.wet.gain.value = 0.55
    reverb.connect(this.wet).connect(this.master)

    this.music = ctx.createGain()
    this.music.gain.value = 0.5
    this.music.connect(this.master)
    this.music.connect(reverb)
    this.fx = ctx.createGain()
    this.fx.gain.value = 0.7
    this.fx.connect(this.master)
    const send = ctx.createGain()
    send.gain.value = 0.35
    this.fx.connect(send).connect(reverb)

    this.filter = ctx.createBiquadFilter()
    this.filter.type = 'lowpass'
    this.filter.frequency.value = 480
    this.filter.Q.value = 0.6
    this.filter.connect(this.music)
    const lfo = ctx.createOscillator()
    const depth = ctx.createGain()
    lfo.frequency.value = 0.05
    depth.gain.value = 160
    lfo.connect(depth).connect(this.filter.frequency)
    lfo.start()

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = this.noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1

    // Air: the sound of a large quiet room.
    const air = ctx.createBufferSource()
    air.buffer = this.noise
    air.loop = true
    const airBand = ctx.createBiquadFilter()
    airBand.type = 'bandpass'
    airBand.frequency.value = 420
    airBand.Q.value = 0.5
    const airGain = ctx.createGain()
    airGain.gain.value = 0.012
    air.connect(airBand).connect(airGain).connect(this.music)
    air.start()
    document.addEventListener('visibilitychange', this.onVisibility)
    return true
  }

  private hall(ctx: AudioContext, seconds: number) {
    const n = Math.floor(ctx.sampleRate * seconds)
    const b = ctx.createBuffer(2, n, ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c)
      let lp = 0
      for (let i = 0; i < n; i++) {
        const t = i / n
        // Darken the tail as it decays, like a real room.
        lp += (Math.random() * 2 - 1 - lp) * (0.75 - 0.6 * t)
        d[i] = lp * Math.pow(1 - t, 3.2)
      }
    }
    return b
  }

  private onVisibility = () => {
    if (!this.ctx || !this.state.on) return
    if (document.hidden) void this.ctx.suspend()
    else void this.ctx.resume()
  }

  /** Call from a click or key press: browsers refuse sound otherwise. */
  async start() {
    if (!this.ctx && !this.build()) return
    const ctx = this.ctx!
    this.set({ on: true })
    try {
      await ctx.resume()
    } catch {
      this.set({ on: false })
      return
    }
    this.fadeTo(this.state.volume, 1.6)
    if (!this.timer) {
      this.nextChord = ctx.currentTime + 0.05
      this.nextNote = ctx.currentTime + 3
      this.timer = window.setInterval(this.tick, 200)
      this.tick()
    }
  }

  stop() {
    if (!this.ctx) return
    this.set({ on: false })
    this.fadeTo(0, 0.4)
    window.setTimeout(() => {
      if (!this.state.on) {
        window.clearInterval(this.timer)
        this.timer = 0
        void this.ctx?.suspend()
      }
    }, 600)
  }

  toggle() {
    if (this.state.on) this.stop()
    else void this.start()
  }

  setVolume(v: number) {
    const volume = clamp(v)
    this.set({ volume })
    save('volume', volume)
    if (this.state.on) this.fadeTo(volume, 0.08)
  }

  private fadeTo(v: number, seconds: number) {
    const g = this.master.gain
    const now = this.ctx!.currentTime
    g.cancelScheduledValues(now)
    g.setValueAtTime(g.value, now)
    // Squared, because loudness is not linear.
    g.linearRampToValueAtTime(v * v * 1.1, now + seconds)
  }

  /** 0 at the top of the page, 1 at the end. Opens the filter, adds notes. */
  setBrightness(v: number) {
    this.bright = clamp(v)
    if (this.ctx && this.state.on) this.filter.frequency.setTargetAtTime(420 + this.bright * 1700, this.ctx.currentTime, 1.2)
  }

  /** Current loudness, 0 to 1. Drives the sound button's animation. */
  level() {
    if (!this.ctx || !this.state.on) return 0
    const d = new Uint8Array(64)
    this.meter.getByteTimeDomainData(d)
    let s = 0
    for (const x of d) s += Math.abs(x - 128)
    return clamp((s / d.length / 128) * 5)
  }

  private tick = () => {
    const ctx = this.ctx
    if (!ctx || !this.state.on) return
    const ahead = ctx.currentTime + 0.6
    // After a long pause, carry on from now rather than catching up.
    if (this.nextChord < ctx.currentTime - 1) this.nextChord = ctx.currentTime
    if (this.nextNote < ctx.currentTime - 1) this.nextNote = ctx.currentTime
    while (this.nextChord < ahead) {
      this.chord = CHORDS[this.step++ % CHORDS.length]
      this.pad(this.chord, this.nextChord)
      this.nextChord += CHORD_SECONDS
    }
    while (this.nextNote < ahead) {
      // A soft pattern that fills in as you go down the page.
      if (Math.random() < 0.26 + this.bright * 0.34) {
        const n = this.chord[1 + Math.floor(Math.random() * (this.chord.length - 1))]
        this.mallet(n + (Math.random() < 0.3 ? 12 : 0), this.nextNote, 0.05 + this.bright * 0.03, this.music, 1.8)
      }
      this.nextNote += BEAT
    }
  }

  private pad(notes: number[], at: number) {
    const ctx = this.ctx!
    const end = at + CHORD_SECONDS + 3.5
    notes.forEach((n, i) => {
      const g = ctx.createGain()
      const peak = i === 0 ? 0.12 : 0.05
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(peak, at + 3.4)
      g.gain.setValueAtTime(peak, at + CHORD_SECONDS - 1)
      g.gain.linearRampToValueAtTime(0, end)
      const pan = ctx.createStereoPanner()
      pan.pan.value = i === 0 ? 0 : (i / notes.length - 0.5) * 1.3
      g.connect(pan).connect(i === 0 ? this.music : this.filter)
      const voices = i === 0 ? [0] : [-6, 7]
      voices.forEach((cents) => {
        const o = ctx.createOscillator()
        o.type = i === 0 ? 'sine' : 'triangle'
        o.frequency.value = mtof(n)
        o.detune.value = cents + (Math.random() - 0.5) * 3
        o.connect(g)
        o.start(at)
        o.stop(end + 0.1)
      })
    })
  }

  /** A wooden bar, struck: the note, a bright overtone that dies first, and the tap of the mallet. */
  private mallet(note: number, at: number, gain: number, out: AudioNode, length = 1.1) {
    const ctx = this.ctx!
    const f = mtof(note)
    const part = (freq: number, level: number, seconds: number) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = freq
      g.gain.setValueAtTime(0.0001, at)
      g.gain.exponentialRampToValueAtTime(level, at + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0001, at + seconds)
      o.connect(g).connect(out)
      o.start(at)
      o.stop(at + seconds + 0.03)
    }
    part(f, gain, length)
    part(f * 3.98, gain * 0.26, length * 0.2)
    if (f < 1200) part(f * 9.1, gain * 0.07, 0.05)
  }

  private burst(at: number, length: number, freq: number, q: number, gain: number, to = freq, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ctx!
    const s = ctx.createBufferSource()
    s.buffer = this.noise
    const f = ctx.createBiquadFilter()
    f.type = type
    f.Q.value = q
    f.frequency.setValueAtTime(freq, at)
    f.frequency.exponentialRampToValueAtTime(Math.max(to, 20), at + length)
    const g = ctx.createGain()
    g.gain.setValueAtTime(gain, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    s.connect(f).connect(g).connect(this.fx)
    s.start(at, Math.random())
    s.stop(at + length + 0.02)
  }

  private thump(at: number, from: number, to: number, length: number, gain: number) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.setValueAtTime(from, at)
    o.frequency.exponentialRampToValueAtTime(to, at + length)
    g.gain.setValueAtTime(gain, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + length)
    o.connect(g).connect(this.fx)
    o.start(at)
    o.stop(at + length + 0.02)
  }

  /** Runs an effect only when sound is on, and hands it the current time. */
  private play(run: (t: number) => void) {
    if (this.ctx && this.state.on && this.ctx.state === 'running') run(this.ctx.currentTime + 0.005)
  }

  /** A quick run of bars, up or down the scale. */
  private run(t: number, from: number, count: number, gap: number, gain: number, down = false, length = 0.8) {
    for (let i = 0; i < count; i++) this.mallet(scale(from + (down ? count - 1 - i : i)), t + i * gap, gain, this.fx, length)
  }

  /** One bar of the field, brushed by the pointer. */
  pluck(step: number, strength = 1) {
    this.play((t) => this.mallet(scale(step + 2), t, 0.075 * strength, this.fx, 0.8))
  }
  hover() {
    const now = performance.now()
    if (now - this.lastHover < 60) return
    this.lastHover = now
    this.play((t) => this.mallet(scale(12 + Math.floor(Math.random() * 5)), t, 0.03, this.fx, 0.18))
  }
  /** A key going down. */
  click() {
    this.play((t) => {
      this.burst(t, 0.022, 1900, 1.2, 0.2)
      this.thump(t, 170, 82, 0.09, 0.26)
    })
  }
  /** The first press, and the name coming up after it. Timed to the opening in sections/Gate. */
  open() {
    this.play((t) => {
      this.thump(t + 0.3, 128, 33, 1.5, 0.8)
      this.burst(t + 0.3, 0.09, 900, 0.7, 0.4, 160, 'lowpass')
      this.burst(t + 0.42, 1.9, 160, 0.6, 0.16, 1500)
      this.run(t + 0.5, 0, 15, 0.115, 0.085, false, 1.4)
      ;[53, 60, 65, 69, 72].forEach((n) => this.mallet(n, t + 2.3, 0.1, this.fx, 2.8))
    })
  }
  close() {
    this.play((t) => {
      this.run(t, 6, 4, 0.06, 0.07, true, 0.5)
      this.thump(t + 0.24, 120, 45, 0.35, 0.4)
    })
  }
  /** Something comes up. */
  pop() {
    this.play((t) => {
      this.thump(t, 90, 150, 0.12, 0.3)
      this.run(t + 0.03, 7, 3, 0.07, 0.08, false, 0.9)
    })
  }
  /** One shape changes into another. */
  shift(step = 0) {
    this.play((t) => {
      this.thump(t, 110, 52, 0.28, 0.26)
      this.mallet(scale(5 + (step % 8)), t + 0.02, 0.085, this.fx, 1.2)
      this.mallet(scale(7 + (step % 8)), t + 0.12, 0.06, this.fx, 1.2)
    })
  }
  /** A new section: a run up or down, and more notes the further you go. 0 is the top of the page. */
  travel(to: number) {
    const down = to < this.where
    const same = to === this.where
    this.where = to
    this.setBrightness(to)
    const now = performance.now()
    if (same || now - this.lastRun < 600) return
    this.lastRun = now
    this.play((t) => this.run(t, 3 + Math.round(to * 5), 6, 0.055, 0.045, down))
  }
  merge(combo: number) {
    this.play((t) => {
      const step = 5 + Math.min(combo, 8)
      this.mallet(scale(step), t, 0.15, this.fx, 0.9)
      this.mallet(scale(step + 3), t + 0.08, 0.13, this.fx, 1.2)
      this.thump(t, 160, 70, 0.12, 0.22)
    })
  }
  wrong() {
    this.play((t) => {
      this.thump(t, 130, 74, 0.2, 0.4)
      this.thump(t + 0.09, 104, 58, 0.24, 0.36)
    })
  }
  countdown(last = false) {
    this.play((t) => this.mallet(last ? 77 : 65, t, 0.12, this.fx, last ? 0.9 : 0.25))
  }
  discover() {
    this.play((t) => this.run(t, 8, 7, 0.07, 0.09, false, 1.6))
  }
  /** A letter being typed. */
  key() {
    this.play((t) => {
      this.burst(t, 0.014, 2200 + Math.random() * 900, 1.6, 0.1)
      this.mallet(scale(6 + Math.floor(Math.random() * 7)), t, 0.05, this.fx, 0.35)
    })
  }
}

export const audio = new AudioEngine()

export const useAudio = () =>
  useSyncExternalStore(audio.subscribe, () => audio.state, () => audio.state)
