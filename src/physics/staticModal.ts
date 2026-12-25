import { bump, freeShock } from './bumpStop'
import type { Axle, Setup } from '../state/setup'
import { G, mToMm, mmToM, msToKmh, nmmToNm } from './units'

export type Corner = {
  mass: number
  kw: number
  kr: number
  hz: number
  dampedHz: number
  sagMm: number
  c: number
  liftM: number
  stopLoad: number
  freeMm: number
}

export type Modal = {
  front: Corner
  rear: Corner
  ratio: number
  syncKmh: number | null
  regime: 'flat-ride' | 'neutral' | 'pitch-prone'
}

function calculateCorner(mass: number, axle: Axle, full: boolean): Corner {
  if (mass <= 0) {
    throw new RangeError('Corner sprung mass must be greater than zero')
  }
  if (axle.spring <= 0 || axle.tyre <= 0 || axle.springMR <= 0) {
    throw new RangeError('Spring rate, tyre rate, and spring motion ratio must be greater than zero')
  }

  const springRate = nmmToNm(axle.spring)
  const tyreRate = nmmToNm(axle.tyre)
  const wheelRate = springRate * axle.springMR * axle.springMR
  const rideRate = (wheelRate * tyreRate) / (wheelRate + tyreRate)
  const hz = Math.sqrt(rideRate / mass) / (2 * Math.PI)
  const dampedHz = hz * Math.sqrt(Math.max(0, 1 - axle.zeta * axle.zeta))
  const sagMm = mToMm((mass * G) / wheelRate)
  const c = 2 * axle.zeta * Math.sqrt(rideRate * mass)

  const freeMm = (freeShock(axle, full) * 1000) / axle.damperMR
  const gap = freeMm / 1000
  const corner = {
    mass,
    kw: wheelRate,
    kr: rideRate,
    hz,
    dampedHz,
    sagMm,
    c,
    liftM: 0,
    stopLoad: 0,
    freeMm,
  }
  if (gap < 0 && axle.stopMm > 0) {
    let lo = 0
    let hi = -gap
    for (let i = 0; i < 45; i++) {
      const h = (lo + hi) / 2
      if (bump(axle, full, corner, -h).force > wheelRate * h) lo = h
      else hi = h
    }
    corner.liftM = (lo + hi) / 2
    corner.freeMm = (gap + corner.liftM) * 1000
    corner.stopLoad = bump(axle, full, corner, 0).force
  }
  return corner
}

export function staticModal(s: Setup): Modal {
  const frontWeight = s.frontPct / 100
  const front = calculateCorner((s.massKg * frontWeight) / 2 - s.front.unsprung, s.front, s.full)
  const rear = calculateCorner((s.massKg * (1 - frontWeight)) / 2 - s.rear.unsprung, s.rear, s.full)

  const ratio = rear.hz / front.hz
  const regime: Modal['regime'] = ratio > 1.02 ? 'flat-ride' : ratio >= 0.98 ? 'neutral' : 'pitch-prone'
  const syncKmh =
    regime !== 'pitch-prone' && rear.hz > front.hz
      ? msToKmh(mmToM(s.baseMm) / (1 / front.hz - 1 / rear.hz))
      : null

  return { front, rear, ratio, syncKmh, regime }
}
