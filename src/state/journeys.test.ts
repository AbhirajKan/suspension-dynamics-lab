import { describe, expect, it } from 'vitest'
import { kitsFor, modes, platforms } from '../data'
import { damperForceShaft } from '../physics/damper'
import { staticModal } from '../physics/staticModal'
import { G } from '../physics/units'
import { TESTS, freshBench, paired, overridden } from './bench'
import { catalogue, trackMode } from './catalogue'
import { defaults, fitKit, keepDampers } from './setup'
import { parseSnapshot, serialize } from './share'
import { springSweep } from './sweep'

describe('test provenance', () => {
  it('pairs roads and speeds, detecting manual changes including rig overrides', () => {
    for (const m of modes) {
      const conditions = paired(m)
      const t = TESTS.find((t) => t.id === conditions.testId)!
      expect(t.kind).toBe('road')
      expect(overridden(m, t, conditions.speedKmh)).toBe(false)
      expect(overridden(m, t, conditions.speedKmh + 1)).toBe(true)
      expect(
        overridden(
          m,
          TESTS.find((t) => t.kind === 'sweep')!,
          conditions.speedKmh,
        ),
      ).toBe(true)
    }
    expect(paired(trackMode)).toMatchObject({ testId: 'circuit-kerbs', speedKmh: 140 })
  })
  it('round-trips every kit, preserving test and car without sharing other cars', () => {
    const b = freshBench()
    Object.assign(b, paired(trackMode))
    for (const p of platforms) {
      b.platformId = p.id
      for (const kit of kitsFor(p.id)) {
        const s = fitKit(p, defaults(p), kit)
        b.cars[p.id].setup = s
        const parsed = parseSnapshot(serialize(b))
        expect(parsed, kit.id).toMatchObject({
          platformId: p.id,
          ...paired(trackMode),
          setup: JSON.parse(JSON.stringify(s)),
        })
        expect(parsed).not.toHaveProperty('cars')
      }
    }
  })
  it('rejects corrupt, incompatible and computationally unsafe imports', () => {
    const item = JSON.parse(serialize(freshBench()))
    for (const bad of [
      null,
      {},
      { ...item, version: 0 },
      { ...item, testId: 'optimumg-impulse' },
      { ...item, speedKmh: 1e-20 },
      { ...item, setup: { ...item.setup, layout: 'bad' } },
      { ...item, setup: { ...item.setup, front: { ...item.setup.front, unsprung: 1e9 } } },
    ]) {
      expect(parseSnapshot(JSON.stringify(bad))).toBeNull()
    }
    expect(parseSnapshot('bad')).toBeNull()
  })
  it('scores road and track separately regardless of a custom bench test', () => {
    const p = platforms.find((p) => p.id === 'g87-m2')!
    const kits = kitsFor(p.id).filter((k) => k.id === 'kw-v3')
    const r = catalogue({
      platform: p,
      setup: defaults(p),
      kits,
      mode: trackMode,
      test: TESTS.find((t) => t.id === 'great-ocean-road')!,
      speedKmh: 80,
      amplitudeMm: 15,
    }).get('kw-v3')!
    expect(r.road.heaveRmsG).toEqual(r.current.heaveRmsG)
    expect(r.track.heaveRmsG).not.toEqual(r.current.heaveRmsG)
    expect(r.road.met).not.toEqual(r.track.met)
  })
})

describe('spring sensitivity', () => {
  const p = platforms.find((p) => p.id === 'zn6-zc6')!
  const test = TESTS.find((t) => t.id === trackMode.defaultRoadProfileId)!
  it('reproduces 7/6 ±1 kgf/mm and isolates a single axle on request', () => {
    const s = defaults(p)
    s.front.spring = 7 * G
    s.rear.spring = 6 * G
    s.front.zeta = 0.56
    s.rear.zeta = 0.54
    const results = springSweep(p, s, test, trackMode, 140, 15, true, 'both')
    results.forEach((r, i) => {
      expect(r!.setup.front.spring / G).toBeCloseTo(6 + i)
      expect(r!.setup.rear.spring / G).toBeCloseTo(5 + i)
      expect(staticModal(r!.setup).front.c).toBeCloseTo(staticModal(s).front.c, 8)
      expect(r!.result.frontCplv).toBeGreaterThan(0)
    })
    expect(results[0]!.setup.front.zeta).toBeGreaterThan(0.56)
    expect(results[2]!.setup.front.zeta).toBeLessThan(0.56)
    const fixed = springSweep(p, s, test, trackMode, 140, 15, false, 'front')
    expect(fixed[0]!.setup.rear).toEqual(s.rear)
    expect(fixed[0]!.setup.front.zeta).toBe(0.56)
    expect(staticModal(fixed[0]!.setup).front.c).toBeLessThan(staticModal(s).front.c)
  })
  it('holds factory shaft damping with lowering springs and scales each branch independently', () => {
    const stock = defaults(p)
    const s = fitKit(
      p,
      stock,
      kitsFor(p.id).find((k) => k.type === 'springs')!,
    )
    expect(staticModal(s).rear.c).toBeCloseTo(staticModal(stock).rear.c)
    const adjusted = keepDampers(s, { ...s, front: { ...s.front, bumpScale: 1.5, reboundScale: 0.5 } })
    for (const v of [0.03, 0.3, -0.03, -0.3]) {
      const f = damperForceShaft(v, 2000, s.valving)
      expect(damperForceShaft(v, 2000, s.valving, adjusted.front)).toBeCloseTo(f * (v > 0 ? 1.5 : 0.5))
      expect(damperForceShaft(v, 2000, s.valving, adjusted.rear)).toBeCloseTo(f)
    }
  })
})
