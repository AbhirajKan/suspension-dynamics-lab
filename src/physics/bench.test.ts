import { describe, expect, it, vi } from 'vitest'
import { bodyFor, kitsFor, modes, platforms, roads } from '../data'
import { freshBench, loadBench, saveBench } from '../state/bench'
import { defaults, fitKit, kitTitle, loadKit } from '../state/setup'
import { SIDES, summarise } from './analysis'
import { bodyGain } from './frequency'
import { advise, evaluate } from './modeEvaluator'
import { SWEEP, sweepExcitation, sweepHz } from './rig'
import { run, simulate, type Excitation } from './solver2dof'

const loops = roads.filter((road) => road.loopable)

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

  it('covers the stated range and stays inside the amplitude', () => {
    expect(sweepHz(0)).toBeCloseTo(SWEEP.fromHz)
    expect(sweepHz(SWEEP.seconds)).toBeCloseTo(SWEEP.toHz)
    const input = sweepExcitation('heave', 20)
    for (let t = 0; t <= SWEEP.seconds; t += 0.01) {
      expect(Math.abs(input(t).front.height)).toBeLessThanOrEqual(0.02 + 1e-12)
    }
  })
})

describe('solver', () => {
  it.each(platforms.map((p) => [p.id, p] as const))('%s loops without a jump once settled', (_, p) => {
    for (const road of loops) {
      const speed = road.defaultSpeedKmh
      const frames = simulate(defaults(p), road, speed, (road.lengthM * 3.6) / speed, 0.16, 4)
      const first = frames[0]!
      const last = frames[frames.length - 1]!
      for (const side of SIDES) {
        expect(Math.abs(first[side].height - last[side].height)).toBeLessThan(0.0015)
      }
    }
  })

  it.each(platforms.map((p) => [p.id, p] as const))(
    '%s matches the linear response off the stops',
    (_, p) => {
      const s = defaults(p)
      // Remove the stops so the time-domain run is linear.
      s.front.stopMm = s.rear.stopMm = 0
      for (const mode of ['heave', 'pitch'] as const) {
        for (const hz of [0.8, 1.4, 3, 6]) {
          const w = 2 * Math.PI * hz
          const input: Excitation = (t) => {
            const front = { height: 0.005 * Math.sin(w * t), velocity: 0.005 * w * Math.cos(w * t) }
            const k = mode === 'heave' ? 1 : -1
            return { front, rear: { height: k * front.height, velocity: k * front.velocity } }
          }
          const frames = run(s, input, 4 / hz, 0, 12)
          const gain = bodyGain(s, mode, hz)
          for (const side of SIDES) {
            const peak = Math.max(...frames.map((f) => Math.abs(f[side].height))) / 0.005
            expect(peak / gain[side]).toBeCloseTo(1, 1)
            expect(Math.abs(peak - gain[side])).toBeLessThan(0.02)
          }
        }
      }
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
    expect(fitted.front).toEqual({ ...fitKit(platform, stock, kit).front, tyre: 300 })
  })

  it('names kits without repeating the brand', () => {
    expect(kitTitle({ brand: 'BMW M Performance', kitName: 'M Performance HAS Kit' })).toBe(
      'BMW M Performance HAS Kit',
    )
    expect(kitTitle({ brand: 'KW', kitName: 'V4 Clubsport' })).toBe('KW V4 Clubsport')
  })
})
