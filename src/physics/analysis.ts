import type { Setup } from '../state/setup'
import type { Frame } from './solver2dof'
import { staticModal, type Corner } from './staticModal'
import { G } from './units'

export type Side = 'front' | 'rear'
export const SIDES: Side[] = ['front', 'rear']

/** Shaft speed that splits low-speed (body control) from high-speed (road input) damping. */
export const LOW_SPEED_MMS = 50
const BIN_MMS = 25
const LIMIT_MMS = 500

export type DamperUse = {
  bins: { mms: number; share: number }[]
  zones: { highRebound: number; lowRebound: number; lowBump: number; highBump: number }
  peakBumpMms: number
  peakReboundMms: number
  /** Damper rate at the shaft (N·s/m). */
  rate: number
}

export type AxleRun = {
  maxBumpMm: number
  maxDroopMm: number
  stopShare: number
  minZeta: number
  /** Lowest tyre load as a share of static; 0 or less means the tyre would leave the ground. */
  minLoad: number
  maxLoad: number
  damper: DamperUse
}

export type RunSummary = { front: AxleRun; rear: AxleRun; heaveRmsG: number; pitchRangeDeg: number }

export function staticLoadN(corner: Corner, unsprungKg: number): number {
  return (corner.mass + unsprungKg) * G
}

function axleRun(s: Setup, corner: Corner, frames: Frame[], side: Side): AxleRun {
  const axle = s[side]
  const load = staticLoadN(corner, axle.unsprung)
  const half = LIMIT_MMS / BIN_MMS
  const counts = new Array<number>(half * 2).fill(0)
  const zones = { highRebound: 0, lowRebound: 0, lowBump: 0, highBump: 0 }
  const out = { bump: 0, droop: 0, stop: 0, zeta: Infinity, min: Infinity, max: 0, fast: 0, slow: 0 }

  for (const frame of frames) {
    const end = frame[side]
    const mm = end.wheel * 1000
    const mms = end.wheelVelocity * axle.damperMR * 1000
    const ratio = 1 + end.force / load
    out.bump = Math.max(out.bump, mm)
    out.droop = Math.max(out.droop, -mm)
    if (end.stop.contact) out.stop += 1
    out.zeta = Math.min(out.zeta, end.stop.zeta)
    out.min = Math.min(out.min, ratio)
    out.max = Math.max(out.max, ratio)
    out.fast = Math.max(out.fast, mms)
    out.slow = Math.max(out.slow, -mms)
    counts[Math.min(half * 2 - 1, Math.max(0, Math.floor(mms / BIN_MMS) + half))] += 1
    if (mms >= LOW_SPEED_MMS) zones.highBump += 1
    else if (mms >= 0) zones.lowBump += 1
    else if (mms > -LOW_SPEED_MMS) zones.lowRebound += 1
    else zones.highRebound += 1
  }

  const n = Math.max(1, frames.length)
  return {
    maxBumpMm: out.bump,
    maxDroopMm: out.droop,
    stopShare: out.stop / n,
    minZeta: out.zeta,
    minLoad: out.min,
    maxLoad: out.max,
    damper: {
      bins: counts.map((count, i) => ({ mms: (i - half + 0.5) * BIN_MMS, share: count / n })),
      zones: {
        highRebound: zones.highRebound / n,
        lowRebound: zones.lowRebound / n,
        lowBump: zones.lowBump / n,
        highBump: zones.highBump / n,
      },
      peakBumpMms: out.fast,
      peakReboundMms: out.slow,
      rate: corner.c / (axle.damperMR * axle.damperMR),
    },
  }
}

export function summarise(s: Setup, frames: Frame[]): RunSummary {
  const modal = staticModal(s)
  const mass = modal.front.mass + modal.rear.mass
  let square = 0
  let low = Infinity
  let high = -Infinity
  for (const { front, rear, pitch } of frames) {
    square += ((front.force + rear.force) / mass) ** 2
    low = Math.min(low, pitch)
    high = Math.max(high, pitch)
  }
  return {
    front: axleRun(s, modal.front, frames, 'front'),
    rear: axleRun(s, modal.rear, frames, 'rear'),
    heaveRmsG: Math.sqrt(square / Math.max(1, frames.length)) / G,
    pitchRangeDeg: frames.length ? ((high - low) * 180) / Math.PI : 0,
  }
}
