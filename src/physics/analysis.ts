import type { Setup } from '../state/setup'
import { damperForceShaft, type DamperProfileId } from './damper'
import type { Frame } from './solver2dof'
import { staticModal, type Corner } from './staticModal'
import { G, nmmToNm } from './units'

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
  /** Nominal symmetric damper rate at the shaft (N*s/m). */
  rate: number
  /** Active valving profile used for peak shaft forces. */
  profile: DamperProfileId
  /** Peak compression damper force at the shaft (N) using active valving profile. */
  peakBumpForceN: number
  /** Peak rebound damper force magnitude at the shaft (N) using active valving profile. */
  peakReboundForceN: number
}

export type AxleRun = {
  maxBumpMm: number
  maxDroopMm: number
  stopShare: number
  minZeta: number
  /** Lowest tyre load as a share of static; 0 means the tyre leaves the ground. */
  minLoad: number
  maxLoad: number
  /** Contact Patch Load Variation: RMS(dynamic tyre load) / static corner load (0..1+). */
  cplvRms: number
  damper: DamperUse
}

export type RunSummary = { front: AxleRun; rear: AxleRun; heaveRmsG: number; pitchRangeDeg: number }

export function staticLoadN(corner: Corner, unsprungKg: number): number {
  return (corner.mass + unsprungKg) * G
}

/** Unsprung wheel-hop natural frequency (Hz) for a single corner. */
export function wheelHopHz(corner: Corner, tyreNmm: number, unsprungKg: number): number {
  return Math.sqrt((corner.kw + nmmToNm(tyreNmm)) / unsprungKg) / (2 * Math.PI)
}

function axleRun(s: Setup, corner: Corner, frames: Frame[], side: Side): AxleRun {
  const axle = s[side]
  const load = staticLoadN(corner, axle.unsprung)
  const half = LIMIT_MMS / BIN_MMS
  const counts = new Array<number>(half * 2).fill(0)
  const zones = { highRebound: 0, lowRebound: 0, lowBump: 0, highBump: 0 }
  const out = {
    bump: 0,
    droop: 0,
    stop: 0,
    zeta: Infinity,
    min: Infinity,
    max: 0,
    fast: 0,
    slow: 0,
    loadDeltaSq: 0,
  }

  for (const frame of frames) {
    const end = frame[side]
    const mm = end.wheel * 1000
    const mms = end.wheelVelocity * axle.damperMR * 1000
    const deltaRatio = end.force / load
    const ratio = 1 + deltaRatio
    out.bump = Math.max(out.bump, mm)
    out.droop = Math.max(out.droop, -mm)
    if (end.stop.contact) out.stop += 1
    out.zeta = Math.min(out.zeta, end.stop.zeta)
    out.min = Math.min(out.min, ratio)
    out.max = Math.max(out.max, ratio)
    out.fast = Math.max(out.fast, mms)
    out.slow = Math.max(out.slow, -mms)
    out.loadDeltaSq += deltaRatio * deltaRatio
    counts[Math.min(half * 2 - 1, Math.max(0, Math.floor(mms / BIN_MMS) + half))] += 1
    if (mms >= LOW_SPEED_MMS) zones.highBump += 1
    else if (mms >= 0) zones.lowBump += 1
    else if (mms > -LOW_SPEED_MMS) zones.lowRebound += 1
    else zones.highRebound += 1
  }

  const n = Math.max(1, frames.length)
  const rate = corner.c / (axle.damperMR * axle.damperMR)
  return {
    maxBumpMm: out.bump,
    maxDroopMm: out.droop,
    stopShare: out.stop / n,
    minZeta: out.zeta,
    minLoad: out.min,
    maxLoad: out.max,
    cplvRms: Math.sqrt(out.loadDeltaSq / n),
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
      rate,
      profile: axle.profile ?? s.valving,
      peakBumpForceN: Math.abs(damperForceShaft(out.fast / 1000, rate, axle.profile ?? s.valving, axle)),
      peakReboundForceN: Math.abs(
        damperForceShaft(-out.slow / 1000, rate, axle.profile ?? s.valving, axle),
      ),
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
    square += ((front.bodyForce + rear.bodyForce) / mass) ** 2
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
