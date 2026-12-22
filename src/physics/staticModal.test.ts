import { describe, expect, it } from 'vitest'
import g87Platform from '../../data/platforms/g87-m2.json'
import zn6Platform from '../../data/platforms/zn6-zc6.json'
import { defaults, changeLayout } from '../state/setup'
import { platformSchema } from '../types'
import { staticModal } from './staticModal'

type Fixture = {
  name: string
  platform: typeof g87Platform | typeof zn6Platform
  layout: string
  frontSpring: number
  rearSpring: number
  expected: {
    frontMass: number
    rearMass: number
    frontKw: number
    rearKw: number
    frontKr: number
    rearKr: number
    frontHz: number
    rearHz: number
    ratio: number
    frontSag: number
    rearSag: number
    syncKmh: number | null
    regime: 'flat-ride' | 'neutral' | 'pitch-prone'
  }
}

const fixtures: Fixture[] = [
  {
    name: 'ZN6/ZC6 OEM',
    platform: zn6Platform,
    layout: 'coilover',
    frontSpring: 23,
    rearSpring: 35,
    expected: {
      frontMass: 292.25,
      rearMass: 256.75,
      frontKw: 20.76,
      rearKw: 20.22,
      frontKr: 19.04,
      rearKr: 18.58,
      frontHz: 1.285,
      rearHz: 1.354,
      ratio: 1.054,
      frontSag: 138.1,
      rearSag: 124.5,
      syncKmh: 231.9,
      regime: 'flat-ride',
    },
  },
  {
    name: 'ZN6/ZC6 KW V3',
    platform: zn6Platform,
    layout: 'coilover',
    frontSpring: 40,
    rearSpring: 50,
    expected: {
      frontMass: 292.25,
      rearMass: 256.75,
      frontKw: 36.1,
      rearKw: 28.88,
      frontKr: 31.2,
      rearKr: 25.66,
      frontHz: 1.645,
      rearHz: 1.591,
      ratio: 0.967,
      frontSag: 79.4,
      rearSag: 87.2,
      syncKmh: null,
      regime: 'pitch-prone',
    },
  },
  {
    name: 'ZN6/ZC6 Öhlins R&T',
    platform: zn6Platform,
    layout: 'coilover',
    frontSpring: 60,
    rearSpring: 60,
    expected: {
      frontMass: 292.25,
      rearMass: 256.75,
      frontKw: 54.15,
      rearKw: 34.66,
      frontKr: 43.83,
      rearKr: 30.12,
      frontHz: 1.949,
      rearHz: 1.724,
      ratio: 0.884,
      frontSag: 52.9,
      rearSag: 72.7,
      syncKmh: null,
      regime: 'pitch-prone',
    },
  },
  {
    name: 'G87 M2 OEM Divorced',
    platform: g87Platform,
    layout: 'divorced',
    frontSpring: 33,
    rearSpring: 105,
    expected: {
      frontMass: 404.81,
      rearMass: 363.69,
      frontKw: 30.41,
      rearKw: 43.01,
      frontKr: 27.43,
      rearKr: 37.45,
      frontHz: 1.31,
      rearHz: 1.615,
      ratio: 1.233,
      frontSag: 130.5,
      rearSag: 82.9,
      syncKmh: 68.6,
      regime: 'flat-ride',
    },
  },
  {
    name: 'G87 M2 KW V3 Divorced',
    platform: g87Platform,
    layout: 'divorced',
    frontSpring: 53,
    rearSpring: 140,
    expected: {
      frontMass: 404.81,
      rearMass: 363.69,
      frontKw: 48.84,
      rearKw: 57.34,
      frontKr: 41.59,
      rearKr: 47.88,
      frontHz: 1.613,
      rearHz: 1.826,
      ratio: 1.132,
      frontSag: 81.3,
      rearSag: 62.2,
      syncKmh: 136.8,
      regime: 'flat-ride',
    },
  },
  {
    name: 'G87 M2 Öhlins R&T Divorced',
    platform: g87Platform,
    layout: 'divorced',
    frontSpring: 100,
    rearSpring: 190,
    expected: {
      frontMass: 404.81,
      rearMass: 363.69,
      frontKw: 92.16,
      rearKw: 77.82,
      frontKr: 69.34,
      rearKr: 61.36,
      frontHz: 2.083,
      rearHz: 2.067,
      ratio: 0.992,
      frontSag: 43.1,
      rearSag: 45.8,
      syncKmh: null,
      regime: 'neutral',
    },
  },
  {
    name: 'G87 M2 MCS True Coilover',
    platform: g87Platform,
    layout: 'true-coilover',
    frontSpring: 140,
    rearSpring: 123,
    expected: {
      frontMass: 404.81,
      rearMass: 363.69,
      frontKw: 129.02,
      rearKw: 71.04,
      frontKr: 88.32,
      rearKr: 57.06,
      frontHz: 2.351,
      rearHz: 1.994,
      ratio: 0.848,
      frontSag: 30.8,
      rearSag: 50.2,
      syncKmh: null,
      regime: 'pitch-prone',
    },
  },
]

function expectClose(actual: number, expected: number, tolerance: number): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance)
}

describe('staticModal', () => {
  it.each(fixtures)('$name', (fixture) => {
    const platform = platformSchema.parse(fixture.platform)
    const setup = changeLayout(platform, defaults(platform), fixture.layout)
    setup.front.spring = fixture.frontSpring
    setup.rear.spring = fixture.rearSpring
    const modal = staticModal(setup)
    const expected = fixture.expected

    expectClose(modal.front.mass, expected.frontMass, 0.01)
    expectClose(modal.rear.mass, expected.rearMass, 0.01)
    expectClose(modal.front.kw / 1000, expected.frontKw, 0.01)
    expectClose(modal.rear.kw / 1000, expected.rearKw, 0.01)
    expectClose(modal.front.kr / 1000, expected.frontKr, 0.01)
    expectClose(modal.rear.kr / 1000, expected.rearKr, 0.01)
    expectClose(modal.front.hz, expected.frontHz, 0.01)
    expectClose(modal.rear.hz, expected.rearHz, 0.01)
    expectClose(modal.ratio, expected.ratio, 0.001)
    expectClose(modal.front.sagMm, expected.frontSag, 0.1)
    expectClose(modal.rear.sagMm, expected.rearSag, 0.1)
    expect(modal.regime).toBe(expected.regime)

    if (expected.syncKmh === null) {
      expect(modal.syncKmh).toBeNull()
    } else {
      expect(modal.syncKmh).not.toBeNull()
      if (modal.syncKmh !== null) {
        expectClose(modal.syncKmh, expected.syncKmh, 0.1)
      }
    }

    const frontDampedHz = expected.frontHz * Math.sqrt(Math.max(0, 1 - setup.front.zeta ** 2))
    const rearDampedHz = expected.rearHz * Math.sqrt(Math.max(0, 1 - setup.rear.zeta ** 2))
    expectClose(modal.front.dampedHz, frontDampedHz, 0.01)
    expectClose(modal.rear.dampedHz, rearDampedHz, 0.01)

    const frontC = 2 * setup.front.zeta * Math.sqrt(modal.front.kr * modal.front.mass)
    const rearC = 2 * setup.rear.zeta * Math.sqrt(modal.rear.kr * modal.rear.mass)
    expectClose(modal.front.c, frontC, 1e-6 * frontC)
    expectClose(modal.rear.c, rearC, 1e-6 * rearC)
  })
})
