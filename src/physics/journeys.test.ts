import { describe, expect, it } from 'vitest'
import { modes, platforms, roads } from '../data'
import { defaults, keepDampers } from '../state/setup'
import { runTest, TESTS, testedBaseline } from '../state/bench'
import { advise, baseline, evaluate, limits } from './modeEvaluator'
import { staticModal } from './staticModal'
import { run } from './solver2dof'
import { simulate } from './solver2dof'
import { rollStiffness, camberAt } from './roll'
import { distinctPeak, frequencyResponse } from './frequency'
import { summarise } from './analysis'

const toyota = platforms.find((p) => p.id === 'zn6-zc6')!
const flat = { height: 0, velocity: 0 }

describe('audit scenarios', () => {
  for (const p of platforms)
    for (const m of modes) {
      it(`${p.id} ${m.id} has one spring pair and explains any residual constraints`, () => {
        const s = defaults(p)
        const next = testedBaseline(
          p,
          s,
          m,
          TESTS.find((t) => t.id === m.defaultRoadProfileId)!,
          m.referenceSpeedKmh,
          15,
        )
        const frames = runTest(
          next,
          TESTS.find((t) => t.id === m.defaultRoadProfileId)!,
          m.referenceSpeedKmh,
          15,
          m.targets.minSafeEffectiveZeta,
        )
        const ratings = evaluate(next, m, frames)
        expect(limits(ratings)).toEqual([])
        expect(baseline(p, next, m)).toEqual(next)
        for (const rating of evaluate(s, m, []).slice(0, 3)) {
          const fix = advise(p, s, m, rating)
          if (!fix) continue
          expect(fix.next.front.spring).toBe(next.front.spring)
          expect(fix.next.rear.spring).toBe(next.rear.spring)
          expect(staticModal(fix.next).rear.c).toBeCloseTo(staticModal(s).rear.c, 8)
        }
      })
    }
  it('reports impossible travel with a short housing instead of promising a pass', () => {
    const s = defaults(toyota)
    s.front.strokeMm = 30
    const mode = modes.find((m) => m.id === 'fast-road')!
    const test = TESTS.find((t) => t.id === mode.defaultRoadProfileId)!
    const candidate = testedBaseline(toyota, s, mode, test, 80, 15)
    const ratings = evaluate(candidate, mode, runTest(candidate, test, 80, 15, 0.2))
    expect(limits(ratings).join(' ')).toContain('more damper stroke')
  })
  it('balances a lowered car before applying a bump', () => {
    const s = defaults(toyota)
    s.front.dropMm = s.rear.dropMm = 25
    const frames = run(s, () => ({ front: flat, rear: flat }), 2)
    expect(Math.max(...frames.map((f) => Math.abs(f.z) + Math.abs(f.pitch)))).toBeLessThan(1e-10)
    const c = staticModal(s).front
    expect(c.liftM * c.kw).toBeCloseTo(c.stopLoad, 6)
    const last = simulate(
      s,
      roads.find((r) => r.category === 'impulse')!,
      80,
      8,
    ).at(-1)!
    expect(Math.abs(last.front.height) + Math.abs(last.rear.height)).toBeLessThan(0.0001)
    const test = TESTS.find((t) => t.id === 'great-ocean-road')!
    const results = [defaults(toyota), s].map((x) => summarise(x, runTest(x, test, 80, 15, 0.2)))
    expect(results[1].heaveRmsG).toBeCloseTo(0.341, 2)
    expect(results[1].front.stopShare).toBeGreaterThan(results[0].front.stopShare + 0.25)
  })
  it('holds the shaft curve when changing rates or lever arms', () => {
    const s = defaults(toyota)
    const next = keepDampers(s, { ...s, front: { ...s.front, spring: 78, damperMR: 0.8 } })
    expect(staticModal(next).front.c / 0.8 ** 2).toBeCloseTo(staticModal(s).front.c / 0.95 ** 2, 8)
    expect(next.front.zeta).toBeLessThan(s.front.zeta)
  })
  it('rejects endpoints and flat responses', () => {
    const points = frequencyResponse(defaults(toyota), 'heave')
    expect(distinctPeak(points, 7, 20, (p) => p.hz)).toBeNull()
    expect(distinctPeak(points, 7, 20, () => 1)).toBeNull()
    expect(distinctPeak(points, 7, 20, (p) => p.frontHub)?.hz).toBeGreaterThan(10)
  })
  it('matches the virtual work roll fixture', () => {
    const k = rollStiffness(40000, 1500, 0)
    expect(k).toBeCloseTo(785.398, 3)
    expect(rollStiffness(40000, 3000, 0)).toBeCloseTo(4 * k)
    const front = rollStiffness(40000, 1500, k)
    expect(front / (front + k)).toBeCloseTo(2 / 3)
  })
})

it('uses signed wheel movement and the measured camber convention', () => {
  expect(camberAt(-1, -0.2, 20)).toBeCloseTo(-1.4)
  expect(camberAt(-1, -0.2, -10)).toBeCloseTo(-0.8)
  expect(camberAt(-1, 0, 30)).toBe(-1)
})
