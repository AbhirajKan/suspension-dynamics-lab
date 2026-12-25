import type { Setup } from '../state/setup'
import type { Road } from '../types'
import { bump, type Stop } from './bumpStop'
import { damperForceWheel } from './damper'
import { roadAt } from './roadProfile'
import { staticModal } from './staticModal'
import { G, kmhToMs, mmToM, nmmToNm } from './units'

/** Output frame sample interval (s, 500 Hz). */
export const DT = 0.002
/** Sub-steps per output frame (0.5 ms internal RK4 step for 15 Hz wheel-hop & MCU stability). */
const SUB_STEPS = 4
const SUB_DT = DT / SUB_STEPS
/** Typical passenger/sport tyre vertical hysteresis damping (N*s/m). */
export const TYRE_DAMPING = 150

export type End = {
  /** Body height above its static position over this axle (m, up positive). */
  height: number
  /** Road or post height under this axle (m). */
  ground: number
  /** Wheel travel relative to the body (m, bump positive). */
  wheel: number
  /** Wheel travel rate relative to the body (m/s, bump positive). */
  wheelVelocity: number
  /** Dynamic vertical contact-patch tyre force delta from static load (N, clamped >= -staticLoad). */
  force: number
  /** Dynamic vertical suspension force acting upward on the sprung body at this axle (N). */
  bodyForce: number
  stop: Stop
}
export type Frame = { t: number; z: number; pitch: number; front: End; rear: End }
/** 4-DOF half-car state: [z, w, pitch, omega, zu_front, vu_front, zu_rear, vu_rear]. */
type State = [number, number, number, number, number, number, number, number]

export type Ground = { height: number; velocity: number }
/** Ground motion under each axle at time t. Roads and rig posts both reduce to this. */
export type Excitation = (t: number) => { front: Ground; rear: Ground }

export function roadExcitation(road: Road, speedKmh: number, baseMm: number): Excitation {
  const v = kmhToMs(speedKmh)
  const L = mmToM(baseMm)
  const at = (x: number): Ground => {
    const { height, slope } = roadAt(road, x)
    return { height, velocity: v * slope }
  }
  return (t) => ({ front: at(v * t), rear: at(v * t - L) })
}

function advance(y: State, d: State, step: number): State {
  return [
    y[0] + d[0] * step,
    y[1] + d[1] * step,
    y[2] + d[2] * step,
    y[3] + d[3] * step,
    y[4] + d[4] * step,
    y[5] + d[5] * step,
    y[6] + d[6] * step,
    y[7] + d[7] * step,
  ]
}

/**
 * Integrates the 4-DOF half-car (sprung heave + pitch + front/rear unsprung masses) for `seconds`.
 * `settle` runs the same input before t = 0 without recording it, so looped roads start in steady state.
 */
export function run(s: Setup, input: Excitation, seconds: number, floor = 0.16, settle = 0): Frame[] {
  const { front, rear } = staticModal(s)
  const mass = front.mass + rear.mass
  const L = mmToM(s.baseMm)
  const a = (L * rear.mass) / mass
  const b = L - a
  const inertia = mass * s.inertia * a * b

  const muf = s.front.unsprung
  const mur = s.rear.unsprung
  const ktf = nmmToNm(s.front.tyre)
  const ktr = nmmToNm(s.rear.tyre)
  const staticLoadF = (front.mass + muf) * G
  const staticLoadR = (rear.mass + mur) * G

  const frames: Frame[] = []

  function evaluateEnd(
    axle: Setup['front'],
    corner: typeof front,
    kt: number,
    staticLoad: number,
    zBody: number,
    vBody: number,
    zu: number,
    vu: number,
    ground: Ground,
  ): End {
    const wheel = zu - zBody
    const wheelVelocity = vu - vBody
    const stop = bump(axle, s.full, corner, wheel, floor)
    const damp = damperForceWheel(
      wheelVelocity,
      corner.c,
      axle.damperMR,
      axle.profile ?? s.valving,
      axle,
    )
    const bodyForce = corner.kw * wheel + stop.force - corner.stopLoad + damp
    const rawTyre = kt * (ground.height - zu) + TYRE_DAMPING * (ground.velocity - vu)
    const force = rawTyre < -staticLoad ? -staticLoad : rawTyre
    return {
      height: zBody,
      ground: ground.height,
      wheel,
      wheelVelocity,
      force,
      bodyForce,
      stop,
    }
  }

  function derivative(
    t: number,
    ground: ReturnType<Excitation>,
    [z, w, pitch, omega, zuf, vuf, zur, vur]: State,
    sample = false,
  ): State {
    const f = evaluateEnd(
      s.front,
      front,
      ktf,
      staticLoadF,
      z + a * pitch,
      w + a * omega,
      zuf,
      vuf,
      ground.front,
    )
    const r = evaluateEnd(
      s.rear,
      rear,
      ktr,
      staticLoadR,
      z - b * pitch,
      w - b * omega,
      zur,
      vur,
      ground.rear,
    )
    if (sample) frames.push({ t, z, pitch, front: f, rear: r })
    return [
      w,
      (f.bodyForce + r.bodyForce) / mass,
      omega,
      (a * f.bodyForce - b * r.bodyForce) / inertia,
      vuf,
      (f.force - f.bodyForce) / muf,
      vur,
      (r.force - r.bodyForce) / mur,
    ]
  }

  const y: State = [0, 0, 0, 0, 0, 0, 0, 0]
  const nFrames = Math.round(seconds / DT)
  const fromFrame = -Math.round(settle / DT)
  const totalStart = fromFrame * SUB_STEPS
  const totalEnd = nFrames * SUB_STEPS
  let ground = input(totalStart * SUB_DT)

  for (let step = totalStart; step < totalEnd; step += 1) {
    const t = step * SUB_DT
    const middle = input(t + SUB_DT / 2)
    const next = input((step + 1) * SUB_DT)
    const sample = step >= 0 && step % SUB_STEPS === 0
    const k1 = derivative(t, ground, y, sample)
    const k2 = derivative(t, middle, advance(y, k1, SUB_DT / 2))
    const k3 = derivative(t, middle, advance(y, k2, SUB_DT / 2))
    const k4 = derivative(t, next, advance(y, k3, SUB_DT))
    for (let j = 0; j < 8; j += 1) {
      y[j] += (SUB_DT * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])) / 6
    }
    ground = next
  }

  derivative(nFrames * DT, ground, y, true)
  return frames
}

export function simulate(
  s: Setup,
  road: Road,
  speedKmh: number,
  seconds: number,
  floor = 0.16,
  settle = 0,
): Frame[] {
  return run(s, roadExcitation(road, speedKmh, s.baseMm), seconds, floor, settle)
}
