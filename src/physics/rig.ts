import type { Excitation } from './solver2dof'

export type SweepMode = 'heave' | 'pitch'

export const SWEEP = { seconds: 24, fromHz: 0.5, toHz: 10, cornerHz: 1.5 }

/** Excitation frequency (Hz) at time t of the log sweep. */
export function sweepHz(t: number): number {
  const { seconds, fromHz, toHz } = SWEEP
  return fromHz * (toHz / fromHz) ** (Math.min(seconds, Math.max(0, t)) / seconds)
}

/**
 * Logarithmic sine sweep on two posts. Amplitude is constant below `cornerHz` and then falls with
 * 1/f, which holds peak post velocity constant. The first and last half second are faded so the
 * sweep starts, ends and loops from a level platform.
 */
export function sweepExcitation(mode: SweepMode, amplitudeMm: number): Excitation {
  const { seconds, fromHz, toHz, cornerHz } = SWEEP
  const growth = Math.log(toHz / fromHz) / seconds
  const fade = 0.5
  const at = (t: number) => {
    if (t <= 0 || t >= seconds) return { height: 0, velocity: 0 }
    const hz = sweepHz(t)
    const phase = (2 * Math.PI * (hz - fromHz)) / growth
    const phaseRate = 2 * Math.PI * hz
    const rolled = hz > cornerHz
    const size = (amplitudeMm / 1000) * (rolled ? cornerHz / hz : 1)
    const sizeRate = rolled ? -size * growth : 0
    const edge = Math.min(t, seconds - t)
    const inFade = edge < fade
    const window = inFade ? (1 - Math.cos((Math.PI * edge) / fade)) / 2 : 1
    const windowRate = inFade
      ? ((Math.PI / fade) * Math.sin((Math.PI * edge) / fade) * (t < seconds / 2 ? 1 : -1)) / 2
      : 0
    const sin = Math.sin(phase)
    return {
      height: size * window * sin,
      velocity:
        sizeRate * window * sin + size * windowRate * sin + size * window * phaseRate * Math.cos(phase),
    }
  }
  return (t) => {
    const front = at(t)
    return {
      front,
      rear: mode === 'heave' ? front : { height: -front.height, velocity: -front.velocity },
    }
  }
}
