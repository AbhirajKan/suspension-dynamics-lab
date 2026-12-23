import type { Axle, Setup } from '../state/setup'
import type { Mode, Platform } from '../types'
import type { Frame } from './solver2dof'
import { PRESETS, freeShock } from './bumpStop'
import { staticModal } from './staticModal'

export type Rating = {
  label: string
  value: string
  target: string
  status: 'pass' | 'caution' | 'warning'
  reason: string
  id: RatingId
  n: number | null
  digits: number
  unit: string
  scale: { kind: 'band'; band: Band } | { kind: 'floor'; pass: number; caution: number }
}

export type RatingId =
  | 'front-hz'
  | 'rear-hz'
  | 'ratio'
  | 'front-zeta'
  | 'rear-zeta'
  | 'front-free'
  | 'front-min-zeta'
  | 'rear-free'
  | 'rear-min-zeta'

export type Fix = { text: string; next: Setup }

type Verdict = Pick<Rating, 'label' | 'value' | 'target' | 'status' | 'reason'>
type Band = Mode['targets']['frontFrequencyHz']
type Side = 'front' | 'rear'

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function fixed(value: number, digits: number): string {
  return Number.isFinite(value) ? value.toFixed(digits) : 'n/a'
}

function withUnit(value: string, unit: string): string {
  return unit ? `${value} ${unit}` : value
}

function bandRating(
  id: RatingId,
  label: string,
  value: number,
  band: Band,
  unit: string,
  digits: number,
): Rating {
  return {
    ...bandVerdict(label, value, band, unit, digits),
    id,
    n: Number.isFinite(value) ? value : null,
    digits,
    unit,
    scale: { kind: 'band', band },
  }
}

function bandVerdict(label: string, value: number, band: Band, unit: string, digits: number): Verdict {
  const suffix = unit ? ` ${unit}` : ''
  const target = `${fixed(band.min, digits)}–${fixed(band.max, digits)}${suffix} (ideal ${fixed(band.ideal, digits)}${suffix})`
  const displayed = withUnit(fixed(value, digits), unit)

  if (!Number.isFinite(value)) {
    return {
      label,
      value: displayed,
      target,
      status: 'warning',
      reason: 'No finite value is available.',
    }
  }

  if (value >= band.min && value <= band.max) {
    return {
      label,
      value: displayed,
      target,
      status: 'pass',
      reason: 'Within the target band.',
    }
  }

  const inCaution = value >= band.min - band.cautionMargin && value <= band.max + band.cautionMargin
  const below = value < band.min

  return {
    label,
    value: displayed,
    target,
    status: inCaution ? 'caution' : 'warning',
    reason: inCaution
      ? `${below ? 'Below' : 'Above'} the target band but within the caution margin.`
      : `${below ? 'Below' : 'Above'} the target band and caution margin.`,
  }
}

function floorRating(
  id: RatingId,
  label: string,
  value: number | null,
  passAt: number,
  cautionAt: number,
  unit: string,
  digits: number,
  target: string,
): Rating {
  return {
    ...floorVerdict(label, value, passAt, cautionAt, unit, digits, target),
    id,
    n: value !== null && Number.isFinite(value) ? value : null,
    digits,
    unit,
    scale: { kind: 'floor', pass: passAt, caution: cautionAt },
  }
}

function floorVerdict(
  label: string,
  value: number | null,
  passAt: number,
  cautionAt: number,
  unit: string,
  digits: number,
  target: string,
): Verdict {
  const displayed = withUnit(value === null ? 'n/a' : fixed(value, digits), unit)

  if (value === null || !Number.isFinite(value)) {
    return {
      label,
      value: displayed,
      target,
      status: 'warning',
      reason: 'No observed value is available.',
    }
  }

  if (value >= passAt) {
    return {
      label,
      value: displayed,
      target,
      status: 'pass',
      reason: 'Meets the target floor.',
    }
  }

  if (value >= cautionAt) {
    return {
      label,
      value: displayed,
      target,
      status: 'caution',
      reason: 'Below the target floor but above the caution floor.',
    }
  }

  return {
    label,
    value: displayed,
    target,
    status: 'warning',
    reason: 'Below the caution floor.',
  }
}

function minimumDamping(frames: Frame[], side: Side): number | null {
  let minimum: number | null = null

  for (const frame of frames) {
    const value = frame[side].stop.zeta
    if (!Number.isFinite(value)) continue
    minimum = minimum === null ? value : Math.min(minimum, value)
  }

  return minimum
}

function inverseSpringRate(
  mass: number,
  targetHz: number,
  axle: Axle,
  bounds: Platform['sliderBounds']['springRateFrontNmm'],
): number {
  const targetRideRate = (mass * Math.pow(2 * Math.PI * targetHz, 2)) / 1000

  if (targetRideRate >= axle.tyre) return bounds.max

  const wheelRate = (targetRideRate * axle.tyre) / (axle.tyre - targetRideRate)
  const springRate = wheelRate / (axle.springMR * axle.springMR)
  return clamp(springRate, bounds.min, bounds.max)
}

function staticHz(mass: number, spring: number, axle: Axle): number {
  const wheelRate = spring * axle.springMR * axle.springMR
  const rideRate = (wheelRate * axle.tyre) / (wheelRate + axle.tyre)
  return Math.sqrt((rideRate * 1000) / mass) / (2 * Math.PI)
}

export function evaluate(s: Setup, m: Mode, frames: Frame[]): Rating[] {
  const modal = staticModal(s)
  const targets = m.targets
  const ratings: Rating[] = [
    bandRating('front-hz', 'Front frequency', modal.front.hz, targets.frontFrequencyHz, 'Hz', 2),
    bandRating('rear-hz', 'Rear frequency', modal.rear.hz, targets.rearFrequencyHz, 'Hz', 2),
    bandRating('ratio', 'Frequency ratio', modal.ratio, targets.frequencyRatio, '', 2),
    bandRating('front-zeta', 'Front zeta', s.front.zeta, targets.zeta, '', 2),
    bandRating('rear-zeta', 'Rear zeta', s.rear.zeta, targets.zeta, '', 2),
  ]

  for (const side of ['front', 'rear'] as const) {
    const axle = s[side]
    const freeMm = (freeShock(axle, s.full) * 1000) / axle.damperMR
    ratings.push(
      floorRating(
        `${side}-free`,
        `${side === 'front' ? 'Front' : 'Rear'} free travel`,
        freeMm,
        targets.minFreeWheelBumpTravelMm,
        targets.cautionFreeWheelBumpTravelMm,
        'mm',
        1,
        `≥ ${fixed(targets.minFreeWheelBumpTravelMm, 1)} mm (caution ≥ ${fixed(targets.cautionFreeWheelBumpTravelMm, 1)} mm)`,
      ),
    )

    const minimumZeta = minimumDamping(frames, side)
    ratings.push(
      floorRating(
        `${side}-min-zeta`,
        `${side === 'front' ? 'Front' : 'Rear'} minimum effective zeta`,
        minimumZeta,
        targets.cautionEffectiveZeta,
        targets.minSafeEffectiveZeta,
        '',
        3,
        `≥ ${fixed(targets.cautionEffectiveZeta, 2)} (hard floor ≥ ${fixed(targets.minSafeEffectiveZeta, 2)})`,
      ),
    )
  }

  return ratings
}

function snap(
  value: number,
  { min, max, step }: Platform['sliderBounds']['massKg'],
  up = false,
): number {
  const steps = (value - min) / step
  const rounded = min + (up ? Math.ceil(steps - 1e-9) : Math.round(steps)) * step
  return Number(clamp(rounded, min, max).toFixed(4))
}

/** Removes packers, then ride-height drop, then stop length until the free-travel target is met. */
function freeTravelFix(p: Platform, s: Setup, m: Mode, side: Side): Fix | null {
  const b = p.sliderBounds
  const axle = { ...s[side] }
  const wantMm = m.targets.minFreeWheelBumpTravelMm * axle.damperMR
  let short = wantMm - freeShock(axle, s.full) * 1000
  if (short <= 0) return null
  const steps: string[] = []

  if (axle.packerMm > b.packerMm.min) {
    const next = Math.max(b.packerMm.min, axle.packerMm - Math.ceil(short))
    short -= axle.packerMm - next
    axle.packerMm = next
    steps.push(next === 0 ? 'remove the packers' : `cut packers to ${next} mm`)
  }
  if (short > 0 && !s.full && axle.dropMm > b.loweringDropMm.min) {
    const next = Math.max(b.loweringDropMm.min, axle.dropMm - Math.ceil(short / axle.damperMR))
    axle.dropMm = next
    short = wantMm - freeShock(axle, s.full) * 1000
    steps.push(next === 0 ? 'go back to stock ride height' : `reduce the drop to ${next} mm`)
  }
  if (short > 0 && axle.stopMm > b.bumpStopLengthMm.min) {
    const next = Math.max(b.bumpStopLengthMm.min, Math.floor(axle.stopMm - short))
    short -= axle.stopMm - next
    axle.stopMm = next
    steps.push(`fit a ${next} mm stop`)
  }
  if (!steps.length) return null
  const text = steps.join(', ')
  return {
    text: text[0]!.toUpperCase() + text.slice(1) + (short > 0.01 ? ' (still short of target)' : ''),
    next: { ...s, [side]: axle },
  }
}

/** One concrete change per missed target, using the ideal value where the target is a band. */
export function advise(p: Platform, s: Setup, m: Mode, rating: Rating): Fix | null {
  if (rating.status === 'pass') return null
  const b = p.sliderBounds
  const modal = staticModal(s)
  const springFix = (side: Side, hz: number, name: string): Fix | null => {
    const bounds = side === 'front' ? b.springRateFrontNmm : b.springRateRearNmm
    const spring = snap(inverseSpringRate(modal[side].mass, hz, s[side], bounds), bounds)
    if (spring === s[side].spring) return null
    const reached = Math.abs(staticHz(modal[side].mass, spring, s[side]) - hz) < 0.03
    return {
      text: `${name} spring to ${spring} N/mm${reached ? '' : ' (still short of target)'}`,
      next: { ...s, [side]: { ...s[side], spring } },
    }
  }

  switch (rating.id) {
    case 'front-hz':
      return springFix('front', m.targets.frontFrequencyHz.ideal, 'Front')
    case 'rear-hz':
      return springFix('rear', m.targets.rearFrequencyHz.ideal, 'Rear')
    case 'ratio': {
      const { ideal } = m.targets.frequencyRatio
      const rear = springFix('rear', modal.front.hz * ideal, 'Rear')
      if (rear && !rear.text.includes('still short')) return rear
      return springFix('front', modal.rear.hz / ideal, 'Front') ?? rear
    }
    case 'front-zeta':
    case 'rear-zeta': {
      const side = rating.id === 'front-zeta' ? 'front' : 'rear'
      const zeta = snap(m.targets.zeta.ideal, b.zeta)
      return {
        text: `${side === 'front' ? 'Front' : 'Rear'} damping to ζ ${zeta.toFixed(2)}`,
        next: { ...s, [side]: { ...s[side], zeta } },
      }
    }
    case 'front-free':
      return freeTravelFix(p, s, m, 'front')
    case 'rear-free':
      return freeTravelFix(p, s, m, 'rear')
    case 'front-min-zeta':
    case 'rear-min-zeta': {
      const side = rating.id === 'front-min-zeta' ? 'front' : 'rear'
      const soft = PRESETS['soft-street'].progressive
      if (s[side].stiffness <= soft) return null
      return {
        text: `Try the soft-street stop on the ${side}`,
        next: { ...s, [side]: { ...s[side], preset: 'soft-street', stiffness: soft } },
      }
    }
  }
}

export function baseline(p: Platform, s: Setup, m: Mode): Setup {
  const target = m.recommendedBaseline
  const zb = p.sliderBounds.zeta
  const pb = p.sliderBounds.packerMm
  const packer = clamp(target.targetPackerMm, pb.min, pb.max)
  const stiffness = PRESETS[target.targetMcuPresetId].progressive
  const modal = staticModal(s)
  const frontSpring = inverseSpringRate(
    modal.front.mass,
    target.targetFrontFrequencyHz,
    s.front,
    p.sliderBounds.springRateFrontNmm,
  )
  const rearSpring = inverseSpringRate(
    modal.rear.mass,
    target.targetRearFrequencyHz,
    s.rear,
    p.sliderBounds.springRateRearNmm,
  )

  return {
    ...s,
    front: {
      ...s.front,
      spring: frontSpring,
      zeta: clamp(target.targetZetaFront, zb.min, zb.max),
      packerMm: packer,
      preset: target.targetMcuPresetId,
      stiffness,
    },
    rear: {
      ...s.rear,
      spring: rearSpring,
      zeta: clamp(target.targetZetaRear, zb.min, zb.max),
      packerMm: packer,
      preset: target.targetMcuPresetId,
      stiffness,
    },
  }
}
