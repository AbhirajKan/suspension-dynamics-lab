import type { End, Frame } from '../physics/solver2dof'

type Listener = (frame: Frame, time: number) => void

const lerp = (a: number, b: number, k: number) => a + (b - a) * k

function blend(a: End, b: End, k: number): End {
  const near = k < 0.5 ? a : b
  return {
    height: lerp(a.height, b.height, k),
    ground: lerp(a.ground, b.ground, k),
    wheel: lerp(a.wheel, b.wheel, k),
    wheelVelocity: lerp(a.wheelVelocity, b.wheelVelocity, k),
    force: lerp(a.force, b.force, k),
    bodyForce: lerp(a.bodyForce, b.bodyForce, k),
    stop: {
      ...near.stop,
      remainingMm: lerp(a.stop.remainingMm, b.stop.remainingMm, k),
      zeta: lerp(a.stop.zeta, b.stop.zeta, k),
    },
  }
}

/** Frames are evenly spaced from t = 0, so the sample either side of `time` is a direct lookup. */
export function sampleAt(frames: Frame[], time: number): Frame {
  const last = frames.length - 1
  const step = last > 0 ? frames[last]!.t / last : 1
  const position = Math.min(last, Math.max(0, time / step))
  const i = Math.min(last, Math.floor(position))
  const a = frames[i]!
  const b = frames[Math.min(last, i + 1)]!
  const k = position - i
  return {
    t: time,
    z: lerp(a.z, b.z, k),
    pitch: lerp(a.pitch, b.pitch, k),
    front: blend(a.front, b.front, k),
    rear: blend(a.rear, b.rear, k),
  }
}

/** One clock for the scene, both strut panels and the data log, outside React's render loop. */
export class Playback {
  time = 0
  playing = false
  rate = 1
  private frames: Frame[] = []
  private key = ''
  private raf = 0
  private last: number | null = null
  private listeners = new Set<Listener>()

  get duration(): number {
    return this.frames.length ? this.frames[this.frames.length - 1]!.t : 0
  }

  /** Swaps in a new run. The same test keeps its place on the road; a new test starts again. */
  load(frames: Frame[], key: string) {
    const place = this.duration > 0 && key === this.key ? this.time / this.duration : 0
    this.frames = frames
    this.key = key
    this.time = place * this.duration
    this.emit()
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    if (this.frames.length) listener(sampleAt(this.frames, this.time), this.time)
    return () => this.listeners.delete(listener)
  }

  emit() {
    if (!this.frames.length) return
    const frame = sampleAt(this.frames, this.time)
    for (const listener of this.listeners) listener(frame, this.time)
  }

  seek(time: number) {
    this.time = Math.min(this.duration, Math.max(0, time))
    this.emit()
  }

  setPlaying(playing: boolean) {
    this.playing = playing
    window.cancelAnimationFrame(this.raf)
    this.last = null
    if (playing) this.raf = window.requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    if (!this.playing) return
    if (this.last !== null && this.duration > 0) {
      const delta = Math.min(0.05, Math.max(0, (now - this.last) / 1000)) * this.rate
      this.time = (this.time + delta) % this.duration
      this.emit()
    }
    this.last = now
    this.raf = window.requestAnimationFrame(this.tick)
  }
}
