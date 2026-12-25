import { keepDampers, type Axle, type Setup } from '../state/setup'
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
    const freeMm = modal[side].freeMm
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
    steps.push(next === 0 ? 'remove the packers' : `model packers at ${next} mm`)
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
    steps.push(`model a ${next} mm stop`)
  }
  if (!steps.length) return null
  const text = steps.join(', ')
  return {
    text: text[0]!.toUpperCase() + text.slice(1) + (short > 0.01 ? ' (still short of target)' : ''),
    next: { ...s, [side]: axle },
  }
}

/** All frequency rows use the same coupled pair. A single edit cannot offer conflicting rates. */
export function advise(p: Platform, s: Setup, m: Mode, rating: Rating, hold = true): Fix | null {
  if (rating.status === 'pass' || rating.id.endsWith('min-zeta')) return null
  if (rating.id === 'ratio' || rating.id.endsWith('-hz')) {
    const pair = springPair(p, s, m)
    const next = hold ? keepDampers(s, pair) : pair
    if (next.front.spring === s.front.spring && next.rear.spring === s.rear.spring) return null
    const hit = evaluate(next, m, []).find((r) => r.id === rating.id)?.status === 'pass'
    return {
      text: `Test pair ${next.front.spring.toFixed(1)} / ${next.rear.spring.toFixed(1)} N/mm${hit ? '' : ' (still short of target)'}`,
      next,
    }
  }
  const side = rating.id.startsWith('front') ? 'front' : 'rear'
  if (rating.id.endsWith('free')) return freeTravelFix(p, s, m, side)
  const zeta = m.targets.zeta.ideal
  return {
    text: `Re-valve ${side} to ζ ${zeta.toFixed(2)}`,
    next: { ...s, [side]: { ...s[side], zeta } },
  }
}

function springPair(p: Platform, s: Setup, m: Mode): Setup {
  const target = m.recommendedBaseline
  const modal = staticModal(s)
  const axle = (side: Side, hz: number) => ({
    ...s[side],
    spring: inverseSpringRate(
      modal[side].mass,
      hz,
      s[side],
      side === 'front' ? p.sliderBounds.springRateFrontNmm : p.sliderBounds.springRateRearNmm,
    ),
  })
  return {
    ...s,
    front: axle('front', target.targetFrontFrequencyHz),
    rear: axle('rear', target.targetRearFrequencyHz),
  }
}

export function baseline(p: Platform, s: Setup, m: Mode): Setup {
  const target = m.recommendedBaseline
  let next = springPair(p, s, m)
  const b = p.sliderBounds
  for (const side of ['front', 'rear'] as const) {
    next[side] = {
      ...next[side],
      packerMm: clamp(target.targetPackerMm, b.packerMm.min, b.packerMm.max),
      preset: target.targetMcuPresetId,
      stiffness: PRESETS[target.targetMcuPresetId].progressive,
    }
    next = freeTravelFix(p, next, m, side)?.next ?? next
    // The series ride rate can never exceed the tyre rate, even on the stop.
    const worst =
      m.targets.cautionEffectiveZeta * Math.sqrt((next[side].tyre * 1000) / staticModal(next)[side].kr)
    const desired = side === 'front' ? target.targetZetaFront : target.targetZetaRear
    next[side].zeta = clamp(
      Math.max(desired, Math.ceil(worst * 100) / 100),
      b.zeta.min,
      Math.min(m.targets.zeta.max, b.zeta.max),
    )
  }
  return next
}

/** Explain the remaining constraint, without claiming no other hardware can solve it. */
export function limits(ratings: Rating[]) {
  const reasons = new Set<string>()
  for (const r of ratings) {
    if (r.status === 'pass') continue
    if (r.id.endsWith('free'))
      reasons.add(
        `${r.label} needs more damper stroke than this geometry allows within the stop and height limits.`,
      )
    else if (r.id.endsWith('min-zeta'))
      reasons.add(
        `${r.label} falls to ${r.value} on this test. Stop stiffness overwhelms the baseline damping. Check travel and valving together.`,
      )
    else
      reasons.add(`${r.label} is ${r.value} with the available rates and geometry. Target ${r.target}.`)
  }
  return [...reasons]
}
