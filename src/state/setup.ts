import type { Kit, Platform } from '../types'

import { PRESETS } from '../physics/bumpStop'

export type Axle = {
  unsprung: number
  springMR: number
  damperMR: number
  strokeMm: number
  spring: number
  tyre: number
  zeta: number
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
    spring: k[`springRate${side}Nmm`] ?? prior.spring,
    zeta: k[`defaultZeta${side}`] ?? prior.zeta,
    stopMm: k[`bumpStopLength${side}Mm`] ?? prior.stopMm,
    packerMm: k[`packer${side}Mm`] ?? prior.packerMm,
    dropMm: k[`recommendedDrop${side}Mm`] ?? prior.dropMm,
    preset: k.mcuPresetId ?? prior.preset,
    stiffness: k.mcuPresetId ? PRESETS[k.mcuPresetId].progressive : prior.stiffness,
  })
  return {
    ...next,
    full: k.isFullBodyCoilover ?? next.full,
    front: axle('Front', next.front),
    rear: axle('Rear', next.rear),
  }
}
