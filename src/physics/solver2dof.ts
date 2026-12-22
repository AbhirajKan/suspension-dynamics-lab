import type { Axle, Setup } from '../state/setup'
import type { Road } from '../types'
import { bump, freeShock, type Stop } from './bumpStop'
import { roadAt } from './roadProfile'
import { staticModal, type Corner } from './staticModal'
import { kmhToMs, mmToM, nmmToNm } from './units'

export const DT = 0.002
export type End = { height: number; ground: number; wheel: number; stop: Stop }
export type Frame = { t: number; z: number; pitch: number; front: End; rear: End }
type State = [number, number, number, number]

function cornerForce(axle: Axle, full: boolean, corner: Corner, floor: number) {
  const kt = nmmToNm(axle.tyre)
  const mr = axle.damperMR
  const free = freeShock(axle, full) / mr
  const stroke = Math.max(0.005, 0.75 * mmToM(axle.stopMm)) / mr
  const response = (wheel: number) => bump(axle, full, corner, wheel, floor)
  // Invert monotone displacement at setup time to seed Newton near densification.
  // A linear spring guess can land beyond the tangent cap on very large hits.
  const knots = Array.from({ length: 35 }, (_, i) => {
    const wheel = free + (i * stroke) / 40
    return { wheel, total: wheel + (corner.kw * wheel + response(wheel).force) / kt }
  })
  function solve(total: number) {
    const linear = (total * kt) / (kt + corner.kw)
    if (linear <= free || !axle.stopMm) return linear
    let lo = 0,
      hi = knots.length - 1
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1
      if (knots[mid].total < total) lo = mid
      else hi = mid
    }
    const a = knots[lo],
      b = knots[hi]
    let wheel = a.wheel + ((total - a.total) * (b.wheel - a.wheel)) / (b.total - a.total)
    for (let i = 0; i < 4; i++) {
      const stop = response(wheel)
      wheel -= (corner.kw * wheel + stop.force - kt * (total - wheel)) / (corner.kw + stop.rate + kt)
    }
    return wheel
  }
  return (height: number, velocity: number, ground: number, roadVelocity: number) => {
    const wheel = solve(ground - height)
    const stop = response(wheel)
    const damping = ((corner.c * kt) / (kt + corner.kw + stop.rate)) * (roadVelocity - velocity)
    return { height, ground, wheel, stop, force: corner.kw * wheel + stop.force + damping }
  }
}

function advance(y: State, d: State, step: number): State {
  return [y[0] + d[0] * step, y[1] + d[1] * step, y[2] + d[2] * step, y[3] + d[3] * step]
}

export function simulate(
  s: Setup,
  road: Road,
  speedKmh: number,
  seconds: number,
  floor = 0.16,
): Frame[] {
  const { front, rear } = staticModal(s)
  const mass = front.mass + rear.mass
  const L = mmToM(s.baseMm),
    v = kmhToMs(speedKmh)
  const a = (L * rear.mass) / mass,
    b = L - a
  const inertia = mass * s.inertia * a * b
  const frontForce = cornerForce(s.front, s.full, front, floor)
  const rearForce = cornerForce(s.rear, s.full, rear, floor)
  const frames: Frame[] = []

  function derivative(t: number, [z, w, pitch, omega]: State, sample = false): State {
    const fg = roadAt(road, v * t),
      rg = roadAt(road, v * t - L)
    const f = frontForce(z + a * pitch, w + a * omega, fg.height, v * fg.slope)
    const r = rearForce(z - b * pitch, w - b * omega, rg.height, v * rg.slope)
    if (sample) frames.push({ t, z, pitch, front: f, rear: r })
    return [w, (f.force + r.force) / mass, omega, (a * f.force - b * r.force) / inertia]
  }

  let y: State = [0, 0, 0, 0]
  const n = Math.round(seconds / DT)
  for (let i = 0; i < n; i++) {
    const t = i * DT
    const k1 = derivative(t, y, true)
    const k2 = derivative(t + DT / 2, advance(y, k1, DT / 2))
    const k3 = derivative(t + DT / 2, advance(y, k2, DT / 2))
    const k4 = derivative(t + DT, advance(y, k3, DT))
    for (let j = 0; j < 4; j++) y[j] += (DT * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])) / 6
  }
  derivative(n * DT, y, true)
  return frames
}
