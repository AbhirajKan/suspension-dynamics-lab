import type { Axle } from '../state/setup'
import type { Corner } from './staticModal'

export type Stop = {
  force: number
  rate: number
  freeMm: number
  remainingMm: number
  eff: number
  zeta: number
  contact: boolean
  kick: boolean
  caution: boolean
}

type Preset = {
  tip: number
  progressive: number
  exponent: number
}

export const PRESETS = {
  'soft-street': { tip: 10, progressive: 25, exponent: 2 },
  'oem-medium': { tip: 15, progressive: 45, exponent: 2 },
  'firm-track': { tip: 25, progressive: 85, exponent: 2.2 },
} satisfies Record<string, Preset>

const U_CAP = 0.85

// Tangent continuation above the cap keeps both force and slope continuous.
function curve(x: number, max: number, tip: number, progressive: number, n: number) {
  const u = Math.min(x / max, U_CAP)
  const rate = tip + progressive * ((1 - u) ** (-n - 1) - 1)
  const force = tip * u * max + ((progressive * max) / n) * ((1 - u) ** -n - 1 - n * u)
  return { force: force + rate * (x - u * max), rate }
}

export function freeShock(a: Axle, full: boolean): number {
  const availableMm = full ? a.strokeMm : Math.max(0, a.strokeMm - a.dropMm * a.damperMR)
  return (availableMm - a.stopMm - a.packerMm) / 1000
}

export function bump(a: Axle, full: boolean, c: Corner, wheelM: number, floor = 0.16): Stop {
  const mr = a.damperMR
  const freeM = freeShock(a, full) + c.liftM * mr
  const freeWheelM = freeM / mr
  const shockM = wheelM * mr
  const xBsM = Math.max(0, shockM - freeM)
  const stopLengthMm = Math.max(0, a.stopMm)
  const xMaxM = stopLengthMm > 0 ? Math.max(0.005, 0.00075 * stopLengthMm) : 0
  const contact = xBsM > 0 && xMaxM > 0

  const preset = PRESETS[a.preset]
  const progressive = a.stiffness
  const tip = progressive === preset.progressive ? preset.tip : Math.max(8, 0.33 * progressive)
  const exponent = preset.exponent

  let shockForce = 0
  let shockRate = 0
  if (contact) {
    const result = curve(xBsM, xMaxM, tip * 1000, progressive * 1000, exponent)
    shockForce = result.force
    shockRate = result.rate
  }

  const mrSquared = mr * mr
  const force = shockForce * mr
  const rate = shockRate * mrSquared
  const tyreRate = a.tyre * 1000
  const suspensionRate = c.kw + rate
  const eff = (suspensionRate * tyreRate) / (suspensionRate + tyreRate)
  const denom = 2 * Math.sqrt(eff * c.mass)
  const zeta = denom > 0 ? c.c / denom : 0

  return {
    force,
    rate,
    freeMm: freeWheelM * 1000,
    remainingMm: (freeWheelM - wheelM) * 1000,
    eff,
    zeta,
    contact,
    kick: zeta < 0.16 || zeta < floor,
    caution: zeta < 0.22 || zeta < a.zeta * 0.65,
  }
}
