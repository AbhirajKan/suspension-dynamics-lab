import type { Setup } from '../state/setup'
import { bump } from './bumpStop'
import { linearisedWheelRate } from './damper'
import type { SweepMode } from './rig'
import { TYRE_DAMPING } from './solver2dof'
import { staticModal } from './staticModal'
import { mmToM, nmmToNm } from './units'

export type GainPoint = {
  hz: number
  /** Sprung body displacement gain over front axle (|z_sf / z_g|). */
  front: number
  /** Sprung body displacement gain over rear axle (|z_sr / z_g|). */
  rear: number
  /** Unsprung hub displacement gain at front wheel (|z_uf / z_g|). */
  frontHub: number
  /** Unsprung hub displacement gain at rear wheel (|z_ur / z_g|). */
  rearHub: number
  /** Dimensionless contact-patch tyre load gain at front (|F_tyre / (K_t * z_g)|). */
  frontTyre: number
  /** Dimensionless contact-patch tyre load gain at rear (|F_tyre / (K_t * z_g)|). */
  rearTyre: number
}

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
 * Exact linearised 4-DOF half-car frequency response (sprung heave + pitch + front/rear unsprung
 * masses with tyre damping and the stop tangent at equilibrium). Captures both sprung body modes
 * (1–2.5 Hz) and unsprung wheel-hop modes (10–15 Hz).
 */
export function bodyGain(s: Setup, mode: SweepMode, hz: number): GainPoint {
  const { front, rear } = staticModal(s)
  const mass = front.mass + rear.mass
  const L = mmToM(s.baseMm)
  const a = (L * rear.mass) / mass
  const b = L - a
  const inertia = mass * s.inertia * a * b
  const w = 2 * Math.PI * hz
  const w2 = w * w

  const corner = (c: typeof front, axle: Setup['front']) => {
    const kt = nmmToNm(axle.tyre)
    const cLin = linearisedWheelRate(c.c, axle.profile ?? s.valving, axle)
    const stopRate = c.liftM > 0 ? bump(axle, s.full, c, 0).rate : 0
    const zs: Complex = [c.kw + stopRate, w * cLin]
    const zt: Complex = [kt, w * TYRE_DAMPING]
    const denom = add(add(zs, zt), [-w2 * axle.unsprung, 0])
    const dg = div(mul(zs, zt), denom)
    const db = div(mul(zs, add(zt, [-w2 * axle.unsprung, 0])), denom)
    return { kt, zs, zt, denom, dg, db }
  }

  const cf = corner(front, s.front)
  const cr = corner(rear, s.rear)
  const gr = mode === 'heave' ? 1 : -1

  const m11 = add(add(cf.db, cr.db), [-w2 * mass, 0])
  const m12 = sub(scale(cf.db, a), scale(cr.db, b))
  const m22 = add(add(scale(cf.db, a * a), scale(cr.db, b * b)), [-w2 * inertia, 0])
  const f1 = add(cf.dg, scale(cr.dg, gr))
  const f2 = sub(scale(cf.dg, a), scale(cr.dg, b * gr))
  const det = sub(mul(m11, m22), mul(m12, m12))
  const z = div(sub(mul(f1, m22), mul(m12, f2)), det)
  const pitch = div(sub(mul(m11, f2), mul(m12, f1)), det)

  const zsf = add(z, scale(pitch, a))
  const zsr = sub(z, scale(pitch, b))
  const zgFront: Complex = [1, 0]
  const zgRear: Complex = [gr, 0]

  const zuf = div(add(mul(cf.zs, zsf), mul(cf.zt, zgFront)), cf.denom)
  const zur = div(add(mul(cr.zs, zsr), mul(cr.zt, zgRear)), cr.denom)
  const fTyreF = mul(cf.zt, sub(zgFront, zuf))
  const fTyreR = mul(cr.zt, sub(zgRear, zur))

  return {
    hz,
    front: Math.hypot(...zsf),
    rear: Math.hypot(...zsr),
    frontHub: Math.hypot(...zuf),
    rearHub: Math.hypot(...zur),
    frontTyre: Math.hypot(...fTyreF) / cf.kt,
    rearTyre: Math.hypot(...fTyreR) / cr.kt,
  }
}

export function frequencyResponse(
  s: Setup,
  mode: SweepMode,
  fromHz = 0.4,
  toHz = 20,
  count = 200,
): GainPoint[] {
  return Array.from({ length: count }, (_, i) =>
    bodyGain(s, mode, fromHz * (toHz / fromHz) ** (i / (count - 1))),
  )
}

export function distinctPeak(
  points: GainPoint[],
  low: number,
  high: number,
  read: (p: GainPoint) => number,
) {
  const band = points.filter((p) => p.hz >= low && p.hz <= high)
  const i = band.reduce((best, p, j) => (read(p) > read(band[best]) ? j : best), 0)
  if (i === 0 || i === band.length - 1) return null
  const value = read(band[i])
  return value > read(band[i - 1]) && value > read(band[i + 1]) ? band[i] : null
}
