import type { Setup } from '../state/setup'
import type { SweepMode } from './rig'
import { staticModal } from './staticModal'
import { mmToM, nmmToNm } from './units'

export type GainPoint = { hz: number; front: number; rear: number }

type Complex = [number, number]
const add = (a: Complex, b: Complex): Complex => [a[0] + b[0], a[1] + b[1]]
const sub = (a: Complex, b: Complex): Complex => [a[0] - b[0], a[1] - b[1]]
const mul = (a: Complex, b: Complex): Complex => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]
const scale = (a: Complex, k: number): Complex => [a[0] * k, a[1] * k]
const div = (a: Complex, b: Complex): Complex => {
  const d = b[0] * b[0] + b[1] * b[1]
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]
}

/**
 * Body movement over each axle per unit of post movement, for the same half-car as the time-domain
 * solver with the bump stops clear. 1 = the body follows the post; below 1 = the post is isolated.
 */
export function bodyGain(s: Setup, mode: SweepMode, hz: number): GainPoint {
  const { front, rear } = staticModal(s)
  const mass = front.mass + rear.mass
  const L = mmToM(s.baseMm)
  const a = (L * rear.mass) / mass
  const b = L - a
  const inertia = mass * s.inertia * a * b
  const w = 2 * Math.PI * hz
  const stiffness = (corner: typeof front, tyreNmm: number): Complex => {
    const kt = nmmToNm(tyreNmm)
    return [corner.kr, (w * corner.c * kt) / (kt + corner.kw)]
  }
  const df = stiffness(front, s.front.tyre)
  const dr = stiffness(rear, s.rear.tyre)
  const gr = mode === 'heave' ? 1 : -1

  const m11 = add(add(df, dr), [-w * w * mass, 0])
  const m12 = sub(scale(df, a), scale(dr, b))
  const m22 = add(add(scale(df, a * a), scale(dr, b * b)), [-w * w * inertia, 0])
  const f1 = add(df, scale(dr, gr))
  const f2 = sub(scale(df, a), scale(dr, b * gr))
  const det = sub(mul(m11, m22), mul(m12, m12))
  const z = div(sub(mul(f1, m22), mul(m12, f2)), det)
  const pitch = div(sub(mul(m11, f2), mul(m12, f1)), det)

  return {
    hz,
    front: Math.hypot(...add(z, scale(pitch, a))),
    rear: Math.hypot(...sub(z, scale(pitch, b))),
  }
}

export function frequencyResponse(
  s: Setup,
  mode: SweepMode,
  fromHz = 0.4,
  toHz = 10,
  count = 160,
): GainPoint[] {
  return Array.from({ length: count }, (_, i) =>
    bodyGain(s, mode, fromHz * (toHz / fromHz) ** (i / (count - 1))),
  )
}
