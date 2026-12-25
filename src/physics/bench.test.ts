import { describe, expect, it, vi } from 'vitest'
import { bodyFor, kitsFor, modes, platforms, roads } from '../data'
import { freshBench, loadBench, loadRuns, resultOf, saveBench, saveRuns } from '../state/bench'
import { parseSnapshot, serialize } from '../state/share'
import { defaults, fitKit, kitTitle, loadKit } from '../state/setup'
import { SIDES, summarise, wheelHopHz } from './analysis'
import { freeShock } from './bumpStop'
import { DAMPER_PROFILES, damperForceShaft, dynoCurve } from './damper'
import { bodyGain, frequencyResponse } from './frequency'
import { advise, evaluate } from './modeEvaluator'
import { SWEEP, sweepExcitation, sweepHz } from './rig'
import { roadExcitation, run, simulate, type Excitation } from './solver2dof'
import { staticModal } from './staticModal'

const loops = roads.filter((road) => road.loopable)

describe('Undulating road', () => {
  const road = loops.find((r) => r.id === 'great-ocean-road')!

  it('keeps the original Fast Road surface and speed range', () => {
    expect(road).toMatchObject({
      name: 'Undulating road',
      lengthM: 160,
      defaultSpeedKmh: 80,
      speedRangeKmh: { min: 40, max: 130 },
    })
    expect(
      road.features.map((f) => [f.type, f.startM, f.lengthM, f.amplitudeMm, f.cycles ?? null]),
    ).toEqual([
      ['sine-wave', 8, 36, 28, 2],
      ['haversine-bump', 54, 2.4, 32, null],
      ['haversine-dip', 72, 14, -38, null],
      ['sine-wave', 96, 32, 24, 3],
      ['haversine-bump', 138, 1.8, 22, null],
    ])
  })

  it('delays each rear input by wheelbase / speed and scales road velocity with speed', () => {
    const speed = 80 / 3.6
    const input = roadExcitation(road, 80, 2570)
    const slower = roadExcitation(road, 40, 2570)
    for (const x of [12, 54.6, 75, 101, 138.5]) {
      const front = input(x / speed).front
      const rear = input((x + 2.57) / speed).rear
      const slow = slower((2 * x) / speed).front
      expect(rear.height).toBeCloseTo(front.height, 10)
      expect(rear.velocity).toBeCloseTo(front.velocity, 10)
      expect(slow.height).toBeCloseTo(front.height, 10)
      expect(slow.velocity).toBeCloseTo(front.velocity / 2, 10)
    }
    expect(input(55.2 / speed).front.height).toBeCloseTo(0.032, 10)
    expect(input(79 / speed).front.height).toBeCloseTo(-0.038, 10)
  })
})

describe('rig sweep', () => {
  it.each(['heave', 'pitch'] as const)('%s velocity is the derivative of height', (mode) => {
    const input = sweepExcitation(mode, 20)
    const h = 1e-6
    for (const t of [0.1, 0.4, 3, 9, 15, 21, 23.7]) {
      for (const side of SIDES) {
        const slope = (input(t + h)[side].height - input(t - h)[side].height) / (2 * h)
        expect(input(t)[side].velocity).toBeCloseTo(slope, 4)
      }
    }
  })

  it('covers the stated 0.5 to 20 Hz range and stays inside the amplitude', () => {
    expect(sweepHz(0)).toBeCloseTo(SWEEP.fromHz)
    expect(sweepHz(SWEEP.seconds)).toBeCloseTo(SWEEP.toHz)
    expect(SWEEP.toHz).toBe(20)
    const input = sweepExcitation('heave', 20)
    for (let t = 0; t <= SWEEP.seconds; t += 0.01) {
      expect(Math.abs(input(t).front.height)).toBeLessThanOrEqual(0.02 + 1e-12)
    }
  })
})

describe('digressive asymmetric damper model', () => {
  it('is continuous across the knee, asymmetric in rebound vs bump, and digressive at high speed', () => {
    const cShaft = 4000
    for (const id of ['oem-twin-tube', 'digressive-monotube'] as const) {
      const p = DAMPER_PROFILES[id]
      const knee = p.kneeMms / 1000
      const eps = 1e-7
      expect(damperForceShaft(knee - eps, cShaft, id)).toBeCloseTo(
        damperForceShaft(knee + eps, cShaft, id),
        2,
      )
      expect(damperForceShaft(-knee + eps, cShaft, id)).toBeCloseTo(
        damperForceShaft(-knee - eps, cShaft, id),
        2,
      )
      const fBump50 = damperForceShaft(0.05, cShaft, id)
      const fReb50 = Math.abs(damperForceShaft(-0.05, cShaft, id))
      expect(fReb50 / fBump50).toBeGreaterThan(1.9)
      const fBump500 = damperForceShaft(0.5, cShaft, id)
      expect(fBump500).toBeLessThan(damperForceShaft(0.5, cShaft, 'linear') * 0.7)
    }
    const curve = dynoCurve(3000, 0.95, 'digressive-monotube')
    expect(curve[0]!.mms).toBe(-500)
    expect(curve[curve.length - 1]!.mms).toBe(500)
    for (let i = 1; i < curve.length; i += 1) {
      expect(curve[i]!.forceN).toBeGreaterThan(curve[i - 1]!.forceN)
    }
  })
})

describe('shortened-housing coilover bump travel', () => {
  it('gives ZN6 KW V1/V3/Clubsport and G87 KW/Bilstein coilovers realistic positive free wheel travel', () => {
    for (const [platformId, kitIds] of [
      ['zn6-zc6', ['kw-v1', 'kw-v3', 'kw-v3-clubsport']],
      ['g87-m2', ['kw-v3', 'bilstein-evo-se', 'kw-v4-clubsport']],
    ] as const) {
      const p = platforms.find((x) => x.id === platformId)!
      for (const kitId of kitIds) {
        const kit = kitsFor(platformId).find((k) => k.id === kitId)!
        const fitted = fitKit(p, defaults(p), kit)
        const freeF = (freeShock(fitted.front, fitted.full) * 1000) / fitted.front.damperMR
        const freeR = (freeShock(fitted.rear, fitted.full) * 1000) / fitted.rear.damperMR
        expect(freeF, `${platformId} ${kitId} front free travel`).toBeGreaterThan(15)
        expect(freeR, `${platformId} ${kitId} rear free travel`).toBeGreaterThan(15)
      }
    }
  })
})

describe('4-DOF solver', () => {
  it.each(platforms.map((p) => [p.id, p] as const))('%s loops without a jump once settled', (_, p) => {
    for (const road of loops) {
      const speed = road.defaultSpeedKmh
      const frames = simulate(defaults(p), road, speed, (road.lengthM * 3.6) / speed, 0.16, 4)
      const first = frames[0]!
      const last = frames[frames.length - 1]!
      for (const side of SIDES) {
        expect(Math.abs(first[side].height - last[side].height)).toBeLessThan(0.002)
      }
    }
  })

  it.each(platforms.map((p) => [p.id, p] as const))(
    '%s matches the linear 4-DOF frequency response across body and wheel-hop bands',
    (_, p) => {
      const s = defaults(p)
      // Remove stops and use linear valving so time-domain run is strictly linear (small 3 mm amplitude keeps tyre loaded).
      s.front.stopMm = s.rear.stopMm = 0
      s.valving = 'linear'
      for (const mode of ['heave', 'pitch'] as const) {
        for (const hz of [0.8, 1.4, 3, 13]) {
          const w = 2 * Math.PI * hz
          const amp = hz > 5 ? 0.002 : 0.005
          const input: Excitation = (t) => {
            const front = { height: amp * Math.sin(w * t), velocity: amp * w * Math.cos(w * t) }
            const k = mode === 'heave' ? 1 : -1
            return { front, rear: { height: k * front.height, velocity: k * front.velocity } }
          }
          const frames = run(s, input, 4 / hz, 0, 12)
          const gain = bodyGain(s, mode, hz)
          for (const side of SIDES) {
            const peak = Math.max(...frames.map((f) => Math.abs(f[side].height))) / amp
            expect(Math.abs(peak - gain[side])).toBeLessThan(0.025)
          }
        }
      }
    },
  )

  it.each(platforms.map((p) => [p.id, p] as const))(
    '%s exhibits an unsprung wheel-hop mode in the 10-16 Hz band and clamps unilateral tyre lift at >= 0%',
    (_, p) => {
      const s = defaults(p)
      const modal = staticModal(s)
      const fHop = wheelHopHz(modal.front, s.front.tyre, s.front.unsprung)
      expect(fHop).toBeGreaterThan(10)
      expect(fHop).toBeLessThan(16)

      const resp = frequencyResponse(s, 'heave', 0.4, 20, 200)
      const hopPeak = resp.filter((pt) => pt.hz >= 8).reduce((a, b) => (b.frontHub > a.frontHub ? b : a))
      expect(hopPeak.hz).toBeGreaterThan(10)
      expect(hopPeak.hz).toBeLessThan(16)
      expect(hopPeak.frontHub).toBeGreaterThan(1.0)

      const rally = roads.find((r) => r.id === 'tarmac-rally')!
      const frames = simulate(s, rally, 130, (rally.lengthM * 3.6) / 130, 0.16, 4)
      const sum = summarise(s, frames)
      expect(sum.front.minLoad).toBeGreaterThanOrEqual(-1e-9)
      expect(sum.rear.minLoad).toBeGreaterThanOrEqual(-1e-9)
      expect(sum.front.cplvRms).toBeGreaterThan(0.05)
      expect(sum.rear.cplvRms).toBeGreaterThan(0.05)
    },
  )
})

describe('run summary', () => {
  it('accounts for every sample of damper use', () => {
    const frames = simulate(defaults(platforms[0]!), loops[0]!, 80, 5)
    const summary = summarise(defaults(platforms[0]!), frames)
    for (const side of SIDES) {
      const { bins, zones } = summary[side].damper
      expect(bins.reduce((sum, b) => sum + b.share, 0)).toBeCloseTo(1)
      expect(Object.values(zones).reduce((sum, z) => sum + z, 0)).toBeCloseTo(1)
      expect(summary[side].minLoad).toBeLessThan(1)
      expect(summary[side].maxLoad).toBeGreaterThan(1)
      expect(summary[side].cplvRms).toBeGreaterThan(0)
    }
  })
})

describe('advice', () => {
  it('meets each static target it claims to fix', () => {
    let checked = 0
    for (const p of platforms) {
      const setups = [defaults(p), ...kitsFor(p.id).map((kit) => loadKit(p, defaults(p), kit))]
      for (const s of setups) {
        for (const mode of modes) {
          for (const rating of evaluate(s, mode, [])) {
            if (rating.id.endsWith('min-zeta')) continue
            const fix = advise(p, s, mode, rating)
            if (!fix || fix.text.includes('still short')) continue
            const after = evaluate(fix.next, mode, []).find((r) => r.id === rating.id)!
            expect(after.status, `${p.id} ${mode.id} ${rating.id}: ${fix.text}`).toBe('pass')
            checked += 1
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(50)
  })
})

describe('side elevations', () => {
  it.each(platforms.map((p) => [p.id, p] as const))('%s is drawn to its published size', (_, p) => {
    const body = bodyFor(p.id)
    const wheelbase = p.massAndDimensions.wheelbaseMm
    expect(body.frontOverhangMm + wheelbase + body.rearOverhangMm).toBeCloseTo(body.lengthMm, 0)
    const n = body.outline.match(/-?\d+/g)!.map(Number)
    const xs = n.filter((_, i) => i % 2 === 0)
    const ys = n.filter((_, i) => i % 2 === 1)
    expect(Math.abs(Math.max(...xs) - wheelbase - body.frontOverhangMm)).toBeLessThan(25)
    expect(Math.abs(Math.min(...xs) + body.rearOverhangMm)).toBeLessThan(25)
    expect(Math.abs(-Math.min(...ys) - body.heightMm)).toBeLessThan(25)
  })
})

describe('bench state', () => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  })

  it('retains the Fast Road ID for shared setups and updates only the generated test label in saved runs', () => {
    const bench = freshBench()
    expect(parseSnapshot(serialize(bench))).toMatchObject({
      modeId: 'fast-road',
      testId: 'great-ocean-road',
      speedKmh: 80,
    })
    const { platformId } = bench
    const { setup } = bench.cars[platformId]!
    const mode = modes.find((m) => m.id === bench.modeId)!
    const road = roads.find((r) => r.id === bench.testId)!
    const old = {
      id: 'original',
      at: '2026-12-24T10:00:00Z',
      name: 'My Great Ocean Road run',
      platformId,
      setup,
      test: 'Great Ocean Road (B-Road Undulations), 70 km/h',
      mode: mode.name,
      result: resultOf(setup, mode, simulate(setup, road, 70, 1)),
    }
    const conditions = { modeId: mode.id, testId: road.id, speedKmh: 70, amplitudeMm: 15 }
    const saved = [old, { ...old, id: 'with-conditions', conditions }]
    saveRuns(saved)
    expect(loadRuns()).toEqual(saved.map((r) => ({ ...r, test: 'Undulating road, 70 km/h' })))
  })

  it('round-trips through storage and falls back when what is stored is unusable', () => {
    const bench = freshBench()
    const car = bench.cars[bench.platformId]!
    car.setup.front.spring = 61
    saveBench(bench)
    expect(loadBench()).toEqual(bench)
    for (const key of store.keys()) store.set(key, '{"platformId":"no-such-car"}')
    expect(loadBench()).toEqual(freshBench())
  })

  it('fits a kit to stock parts but keeps changes to the car itself', () => {
    const platform = platforms.find((p) => p.id === 'g87-m2')!
    const kit = kitsFor(platform.id)[0]!
    const stock = defaults(platform)
    const tuned = {
      ...stock,
      massKg: 1650,
      front: { ...stock.front, tyre: 300, packerMm: 15, zeta: 0.7 },
    }
    const fitted = fitKit(platform, tuned, kit)
    expect(fitted.massKg).toBe(1650)
    expect(fitted.front.tyre).toBe(300)
    const original = fitKit(platform, stock, kit)
    expect(fitted.front).toEqual({ ...original.front, tyre: 300, zeta: fitted.front.zeta })
    expect(staticModal(fitted).front.c).toBeCloseTo(staticModal(original).front.c, 8)
  })

  it('names kits without repeating the brand', () => {
    expect(kitTitle({ brand: 'BMW M Performance', kitName: 'M Performance HAS Kit' })).toBe(
      'BMW M Performance HAS Kit',
    )
    expect(kitTitle({ brand: 'KW', kitName: 'V4 Clubsport' })).toBe('KW V4 Clubsport')
  })
})
