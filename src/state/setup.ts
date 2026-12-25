import { staticModal } from '../physics/staticModal'
import type { Kit, Platform } from '../types'

import { PRESETS } from '../physics/bumpStop'
import type { DamperProfileId } from '../physics/damper'

export type Axle = {
  unsprung: number
  springMR: number
  damperMR: number
  strokeMm: number
  spring: number
  tyre: number
  zeta: number
  profile?: DamperProfileId
  bumpScale?: number
  reboundScale?: number
  stopMm: number
  packerMm: number
  dropMm: number
  preset: keyof typeof PRESETS
  stiffness: number
}
export type Setup = {
  massKg: number
  frontPct: number
  baseMm: number
  inertia: number
  layout: string
  full: boolean
  valving: DamperProfileId
  front: Axle
  rear: Axle
}

function geometry(spec: Platform['frontSuspension']) {
  return {
    springMR: spec.springMotionRatio,
    damperMR: spec.damperMotionRatio,
    strokeMm: spec.stockShockBumpTravelMm,
  }
}

export function defaults(p: Platform): Setup {
  const m = p.massAndDimensions
  const rear = p.rearSuspensionLayouts.find((layout) => layout.isDefault)!
  const axle = (side: 'Front' | 'Rear', spec: Platform['frontSuspension']): Axle => ({
    ...geometry(spec),
    unsprung: m[`unsprungMass${side}Kg`],
    spring: spec.oemSpringRateNmm,
    tyre: p.tyres[`defaultTyreRate${side}Nmm`],
    zeta: p.dampers[`defaultZeta${side}`],
    stopMm: spec.oemBumpStopLengthMm,
    packerMm: spec.oemPackerMm,
    dropMm: p.dampers[`defaultLoweringDrop${side}Mm`],
    preset: spec.oemMcuPresetId,
    stiffness: PRESETS[spec.oemMcuPresetId].progressive,
  })
  return {
    massKg: m.kerbMassKg,
    frontPct: m.frontWeightPercent,
    baseMm: m.wheelbaseMm,
    inertia: m.pitchInertiaFactor,
    layout: rear.id,
    full: p.dampers.defaultIsFullBodyCoilover,
    valving: 'oem-twin-tube',
    front: axle('Front', p.frontSuspension),
    rear: axle('Rear', rear),
  }
}

export function changeLayout(p: Platform, s: Setup, id: string): Setup {
  const layout = p.rearSuspensionLayouts.find((l) => l.id === id)
  if (!layout) throw new Error('Unsupported rear layout')
  return { ...s, layout: id, rear: { ...s.rear, ...geometry(layout) } }
}

export function loadKit(p: Platform, s: Setup, k: Kit): Setup {
  const next = changeLayout(p, s, k.rearLayoutId)
  const axle = (side: 'Front' | 'Rear', prior: Axle): Axle => ({
    ...prior,
    profile: undefined,
    bumpScale: undefined,
    reboundScale: undefined,
    strokeMm: k[`shockBumpTravel${side}Mm`] ?? prior.strokeMm,
    spring: k[`springRate${side}Nmm`] ?? prior.spring,
    zeta: k[`defaultZeta${side}`] ?? prior.zeta,
    stopMm: k[`bumpStopLength${side}Mm`] ?? prior.stopMm,
    packerMm: k[`packer${side}Mm`] ?? prior.packerMm,
    dropMm: k[`recommendedDrop${side}Mm`] ?? prior.dropMm,
    preset: k.mcuPresetId ?? prior.preset,
    stiffness: k.mcuPresetId ? PRESETS[k.mcuPresetId].progressive : prior.stiffness,
  })
  const fitted = {
    ...next,
    full: k.isFullBodyCoilover ?? next.full,
    valving: k.damperProfile ?? next.valving,
    front: axle('Front', next.front),
    rear: axle('Rear', next.rear),
  }
  return k.type === 'springs' || k.type === 'has'
    ? keepDampers(next, {
        ...fitted,
        front: { ...fitted.front, zeta: next.front.zeta },
        rear: { ...fitted.rear, zeta: next.rear.zeta },
      })
    : fitted
}

/** "BMW M Performance" + "M Performance HAS Kit" reads as one name, not a stutter. */
export function kitTitle({ brand, kitName }: Pick<Kit, 'brand' | 'kitName'>): string {
  const words = brand.split(' ')
  for (let i = 0; i < words.length; i += 1) {
    const tail = words.slice(i).join(' ')
    if (kitName.startsWith(`${tail} `)) return [...words.slice(0, i), kitName].join(' ')
  }
  return `${brand} ${kitName}`
}

/** Fits a kit to a stock car, keeping changes to the car itself (mass, balance and tyres). */
export function fitKit(p: Platform, s: Setup, k: Kit): Setup {
  const stock = defaults(p)
  const fitted = loadKit(p, stock, k)
  return keepDampers(fitted, {
    ...fitted,
    massKg: s.massKg,
    frontPct: s.frontPct,
    front: { ...fitted.front, tyre: s.front.tyre },
    rear: { ...fitted.rear, tyre: s.rear.tyre },
  })
}

/** Hold the whole shaft force curve, even if the installation ratio changes. */
export function keepDampers(before: Setup, next: Setup): Setup {
  const old = staticModal(before)
  const now = staticModal(next)
  const adjust = (side: 'front' | 'rear') => {
    const a = next[side]
    if (
      a.zeta !== before[side].zeta ||
      (old[side].c === now[side].c && a.damperMR === before[side].damperMR)
    )
      return a
    const c = old[side].c * (a.damperMR / before[side].damperMR) ** 2
    return { ...a, zeta: c / (2 * Math.sqrt(now[side].kr * now[side].mass)) }
  }
  return { ...next, front: adjust('front'), rear: adjust('rear') }
}
