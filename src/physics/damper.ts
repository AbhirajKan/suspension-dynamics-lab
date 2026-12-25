import type { Axle } from '../state/setup'

export type DamperProfileId = 'oem-twin-tube' | 'digressive-monotube' | 'linear'

export type DamperProfile = {
  id: DamperProfileId
  label: string
  summary: string
  /** Low-speed bump slope relative to symmetric c_shaft (0 <= v <= knee). */
  bumpLow: number
  /** High-speed bump slope relative to symmetric c_shaft (v > knee). */
  bumpHigh: number
  /** Low-speed rebound slope relative to symmetric c_shaft (0 <= |v| <= knee). */
  rebLow: number
  /** High-speed rebound slope relative to symmetric c_shaft (|v| > knee). */
  rebHigh: number
  /** Digressive blow-off knee at the damper shaft (mm/s). */
  kneeMms: number
}

export const DAMPER_PROFILES: Record<DamperProfileId, DamperProfile> = {
  'oem-twin-tube': {
    id: 'oem-twin-tube',
    label: 'OEM twin-tube (2.1:1)',
    summary:
      'Asymmetric street valving (~2.1:1 rebound:bump) with progressive high-speed blow-off above 60 mm/s.',
    bumpLow: 0.65,
    bumpHigh: 0.4,
    rebLow: 1.35,
    rebHigh: 0.7,
    kneeMms: 60,
  },
  'digressive-monotube': {
    id: 'digressive-monotube',
    label: 'Digressive monotube / DFV (2.3:1)',
    summary:
      'OptimumG / DFV-style digressive piston (~2.25:1 rebound:bump) blowing off sharply above 50 mm/s to isolate kerbs.',
    bumpLow: 0.67,
    bumpHigh: 0.33,
    rebLow: 1.5,
    rebHigh: 0.75,
    kneeMms: 50,
  },
  linear: {
    id: 'linear',
    label: 'Linear symmetric (1:1)',
    summary: 'Textbook constant-slope reference with equal bump and rebound rates at every shaft speed.',
    bumpLow: 1,
    bumpHigh: 1,
    rebLow: 1,
    rebHigh: 1,
    kneeMms: 50,
  },
}

/**
 * Damper shaft force (N) for a given shaft velocity (m/s, positive = bump compression,
 * negative = rebound extension) and nominal symmetric shaft rate cShaft (N*s/m).
 */
export function damperForceShaft(
  vShaftMs: number,
  cShaft: number,
  id: DamperProfileId,
  axle?: Axle,
): number {
  cShaft *= (vShaftMs >= 0 ? axle?.bumpScale : axle?.reboundScale) ?? 1
  const p = DAMPER_PROFILES[id]
  if (id === 'linear') return cShaft * vShaftMs
  const knee = p.kneeMms / 1000
  if (vShaftMs >= 0) {
    return vShaftMs <= knee
      ? cShaft * p.bumpLow * vShaftMs
      : cShaft * (p.bumpLow * knee + p.bumpHigh * (vShaftMs - knee))
  }
  const absV = -vShaftMs
  return -(absV <= knee
    ? cShaft * p.rebLow * absV
    : cShaft * (p.rebLow * knee + p.rebHigh * (absV - knee)))
}

/**
 * Wheel-referred damper force (N, positive = resists bump compression) from wheel velocity (m/s),
 * nominal symmetric wheel rate cWheel (N*s/m), and damper motion ratio.
 */
export function damperForceWheel(
  vWheelMs: number,
  cWheel: number,
  damperMR: number,
  id: DamperProfileId,
  axle?: Axle,
): number {
  const vShaft = vWheelMs * damperMR
  const cShaft = cWheel / (damperMR * damperMR)
  return damperForceShaft(vShaft, cShaft, id, axle) * damperMR
}

/** Low-speed mean damping rate at the wheel (N*s/m) for linearised frequency-domain estimates. */
export function linearisedWheelRate(cWheel: number, id: DamperProfileId, axle?: Axle): number {
  const p = DAMPER_PROFILES[id]
  return cWheel * ((p.bumpLow * (axle?.bumpScale ?? 1) + p.rebLow * (axle?.reboundScale ?? 1)) / 2)
}

export type DynoPoint = { mms: number; forceN: number }

/**
 * Shock-dyno force-velocity curve at the damper shaft from -maxMms (rebound) to +maxMms (bump).
 */
export function dynoCurve(
  cWheel: number,
  damperMR: number,
  id: DamperProfileId,
  maxMms = 500,
  steps = 81,
  axle?: Axle,
): DynoPoint[] {
  const cShaft = cWheel / (damperMR * damperMR)
  return Array.from({ length: steps }, (_, i) => {
    const mms = -maxMms + (2 * maxMms * i) / (steps - 1)
    return { mms, forceN: damperForceShaft(mms / 1000, cShaft, id, axle) }
  })
}
