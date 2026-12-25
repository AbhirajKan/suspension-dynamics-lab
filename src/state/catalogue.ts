import { modes } from '../data'
import type { Kit, Mode, Platform } from '../types'
import { resultOf, runTest, TESTS, type Test } from './bench'
import { defaults, fitKit, type Setup } from './setup'

export type Conditions = {
  platform: Platform
  setup: Setup
  kits: Kit[]
  mode: Mode
  test: Test
  speedKmh: number
  amplitudeMm: number
}
export const roadMode = modes.find((m) => m.id === 'fast-road')!
export const trackMode = modes.find((m) => m.id === 'track')!

export function catalogue({ platform, setup, kits, mode, test, speedKmh, amplitudeMm }: Conditions) {
  function compare(s: Setup) {
    const score = (
      m: Mode,
      t = TESTS.find((t) => t.id === m.defaultRoadProfileId)!,
      speed = m.referenceSpeedKmh,
    ) => resultOf(s, m, runTest(s, t, speed, amplitudeMm, m.targets.minSafeEffectiveZeta))
    const road = score(roadMode)
    const track = score(trackMode)
    const current =
      mode.defaultRoadProfileId === test.id && mode.referenceSpeedKmh === speedKmh
        ? mode.id === roadMode.id
          ? road
          : mode.id === trackMode.id
            ? track
            : null
        : null
    return { road, track, current: current ?? score(mode, test, speedKmh) }
  }
  return new Map([
    ['stock', compare(defaults(platform))] as const,
    ...kits.map((k) => [k.id, compare(fitKit(platform, setup, k))] as const),
  ])
}
export type Results = ReturnType<typeof catalogue>
