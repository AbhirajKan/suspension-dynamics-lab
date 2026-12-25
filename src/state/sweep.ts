import { G } from '../physics/units'
import { resultOf, runTest, type Test } from './bench'
import { keepDampers, type Setup } from './setup'
import type { Mode, Platform } from '../types'

export type SweepAxis = 'both' | 'front' | 'rear'
export function springSweep(
  platform: Platform,
  setup: Setup,
  test: Test,
  mode: Mode,
  speed: number,
  amplitude: number,
  hold: boolean,
  axis: SweepAxis,
) {
  const b = platform.sliderBounds
  return [-1, 0, 1].map((step) => {
    const rate = (side: 'front' | 'rear') => {
      const bounds = side === 'front' ? b.springRateFrontNmm : b.springRateRearNmm
      const spring = setup[side].spring + (axis === 'both' || side === axis ? step * G : 0)
      return spring < bounds.min || spring > bounds.max ? null : { ...setup[side], spring }
    }
    const front = rate('front'),
      rear = rate('rear')
    if (!front || !rear) return null
    const next = { ...setup, front, rear }
    const s = hold ? keepDampers(setup, next) : next
    return {
      setup: s,
      result: resultOf(s, mode, runTest(s, test, speed, amplitude, mode.targets.minSafeEffectiveZeta)),
    }
  })
}
