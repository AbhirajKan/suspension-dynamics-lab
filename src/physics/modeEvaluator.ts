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
}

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

function bandRating(label: string, value: number, band: Band, unit: string, digits: number): Rating {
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
  label: string,
  value: number | null,
  passAt: number,
  cautionAt: number,
  unit: string,
  digits: number,
  target: string,
): Rating {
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
    bandRating('Front frequency', modal.front.hz, targets.frontFrequencyHz, 'Hz', 2),
    bandRating('Rear frequency', modal.rear.hz, targets.rearFrequencyHz, 'Hz', 2),
    bandRating('Frequency ratio', modal.ratio, targets.frequencyRatio, '', 2),
    bandRating('Front zeta', s.front.zeta, targets.zeta, '', 2),
    bandRating('Rear zeta', s.rear.zeta, targets.zeta, '', 2),
  ]

  for (const side of ['front', 'rear'] as const) {
    const axle = s[side]
    const freeMm = (freeShock(axle, s.full) * 1000) / axle.damperMR
    ratings.push(
      floorRating(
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
