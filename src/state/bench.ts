import { bodyFor, modes, platforms, roads } from '../data'
import { summarise, type RunSummary } from '../physics/analysis'
import { PRESETS } from '../physics/bumpStop'
import { baseline, evaluate, type Rating } from '../physics/modeEvaluator'
import { SWEEP, sweepExcitation, type SweepMode } from '../physics/rig'
import { run, simulate, type Frame } from '../physics/solver2dof'
import { staticModal } from '../physics/staticModal'
import type { Mode, Platform, Road } from '../types'
import { z } from 'zod'
import { defaults, type Setup } from './setup'

export type Test = { id: string; name: string } & (
  { kind: 'road'; road: Road } | { kind: 'sweep'; sweep: SweepMode }
)

export const TESTS: Test[] = [
  ...roads
    .filter((road) => road.category === 'road-loop')
    .map((road): Test => ({ id: road.id, name: road.name, kind: 'road', road })),
  { id: 'heave-sweep', name: 'Heave sweep, 0.5 to 20 Hz', kind: 'sweep', sweep: 'heave' },
  { id: 'pitch-sweep', name: 'Pitch sweep, 0.5 to 20 Hz', kind: 'sweep', sweep: 'pitch' },
]

/** Seconds of the same road driven before recording starts, so a lap loops without a step. */
const SETTLE = 4

export function runTest(
  setup: Setup,
  test: Test,
  speedKmh: number,
  amplitudeMm: number,
  floor: number,
): Frame[] {
  return test.kind === 'road'
    ? simulate(setup, test.road, speedKmh, (test.road.lengthM * 3.6) / speedKmh, floor, SETTLE)
    : run(setup, sweepExcitation(test.sweep, amplitudeMm), SWEEP.seconds, floor)
}

export function verdict(ratings: Rating[]): Rating['status'] {
  if (ratings.some((r) => r.status === 'warning')) return 'warning'
  return ratings.some((r) => r.status === 'caution') ? 'caution' : 'pass'
}

const finite = z.number().finite()
const axleSchema = z
  .object({
    unsprung: finite.positive(),
    springMR: finite.positive(),
    damperMR: finite.positive(),
    strokeMm: finite.positive(),
    spring: finite.positive(),
    tyre: finite.positive(),
    zeta: finite.positive(),
    profile: z.enum(['oem-twin-tube', 'digressive-monotube', 'linear']).optional(),
    bumpScale: finite.min(0.5).max(1.5).optional(),
    reboundScale: finite.min(0.5).max(1.5).optional(),
    stopMm: finite.min(0),
    packerMm: finite.min(0),
    dropMm: finite.min(0),
    preset: z.enum(Object.keys(PRESETS) as [keyof typeof PRESETS]),
    stiffness: finite.positive(),
  })
  .strict()

export const setupSchema = z
  .object({
    massKg: finite.positive(),
    frontPct: finite.min(20).max(80),
    baseMm: finite.positive(),
    inertia: finite.positive(),
    layout: z.string(),
    full: z.boolean(),
    valving: z.enum(['oem-twin-tube', 'digressive-monotube', 'linear']),
    front: axleSchema,
    rear: axleSchema,
  })
  .strict() satisfies z.ZodType<Setup>

const named = z.object({ name: z.string(), setup: setupSchema })
const carSchema = z.object({ setup: setupSchema, loaded: named.nullable(), reference: named.nullable() })
/** What is bolted to one car. Each car keeps its own, so swapping cars loses nothing. */
export type Car = z.infer<typeof carSchema>
const platformId = z.string().refine((id) => platforms.some((p) => p.id === id))

const benchSchema = z.object({
  platformId,
  cars: z.record(z.string(), carSchema).refine((cars) => platforms.every((p) => cars[p.id])),
  modeId: z.string().refine((id) => modes.some((m) => m.id === id)),
  testId: z.string().refine((id) => TESTS.some((t) => t.id === id)),
  speedKmh: finite.positive(),
  amplitudeMm: finite.min(2).max(40),
  view: z.enum(['road', 'rig']),
  goal: z.enum(['simple', 'compare', 'detail']).optional(),
  hold: z.boolean().optional(),
  xray: z.boolean(),
  motion: z.union([z.literal(1), z.literal(3)]),
  paints: z.record(z.string(), z.string()),
})
export type Bench = z.infer<typeof benchSchema>

export const conditionsSchema = benchSchema.pick({
  modeId: true,
  testId: true,
  speedKmh: true,
  amplitudeMm: true,
})
export type Conditions = z.infer<typeof conditionsSchema>
export function paired(mode: Mode) {
  return { modeId: mode.id, testId: mode.defaultRoadProfileId, speedKmh: mode.referenceSpeedKmh }
}
export function overridden(mode: Mode, test: Test, speed: number) {
  return test.id !== mode.defaultRoadProfileId || speed !== mode.referenceSpeedKmh
}
const runSchema = z.object({
  conditions: conditionsSchema.optional(),
  override: z.boolean().optional(),
  hold: z.boolean().optional(),
  id: z.string(),
  at: z.string(),
  name: z.string().max(80),
  platformId,
  setup: setupSchema,
  // The oldest logs store only this generated label. Preserve speed, results and custom run names.
  test: z
    .string()
    .transform((label) => label.replace('Great Ocean Road (B-Road Undulations), ', 'Undulating road, ')),
  mode: z.string(),
  result: z.object({
    frontHz: finite,
    rearHz: finite,
    frontFreeMm: finite,
    rearFreeMm: finite,
    frontMinZeta: finite,
    rearMinZeta: finite,
    minLoad: finite,
    cplvRms: finite.optional(),
    frontCplv: finite.optional(),
    rearCplv: finite.optional(),
    heaveRmsG: finite,
    pitchDeg: finite,
    met: finite,
    of: finite,
    status: z.enum(['pass', 'caution', 'warning']),
  }),
})
export type Run = z.infer<typeof runSchema>

export function resultOf(
  setup: Setup,
  mode: Mode,
  frames: Frame[],
  summary: RunSummary = summarise(setup, frames),
): Run['result'] {
  const modal = staticModal(setup)
  const ratings = evaluate(setup, mode, frames)
  const n = (id: Rating['id']) => ratings.find((r) => r.id === id)?.n ?? 0
  return {
    frontHz: modal.front.hz,
    rearHz: modal.rear.hz,
    frontFreeMm: n('front-free'),
    rearFreeMm: n('rear-free'),
    frontMinZeta: summary.front.minZeta,
    rearMinZeta: summary.rear.minZeta,
    minLoad: Math.min(summary.front.minLoad, summary.rear.minLoad),
    frontCplv: summary.front.cplvRms,
    rearCplv: summary.rear.cplvRms,
    cplvRms: Math.max(summary.front.cplvRms, summary.rear.cplvRms),
    heaveRmsG: summary.heaveRmsG,
    pitchDeg: summary.pitchRangeDeg,
    met: ratings.filter((r) => r.status === 'pass').length,
    of: ratings.length,
    status: verdict(ratings),
  }
}

export const oem = (platform: Platform) => ({ name: 'OEM', setup: defaults(platform) })
const stockCar = (platform: Platform): Car => ({
  setup: defaults(platform),
  loaded: null,
  reference: oem(platform),
})

export function freshBench(): Bench {
  const platform = platforms[0]!
  const mode = modes.find((m) => m.id === 'fast-road') ?? modes[0]!
  const road = roads.find((r) => r.id === mode.defaultRoadProfileId)!
  return {
    platformId: platform.id,
    cars: Object.fromEntries(platforms.map((p) => [p.id, stockCar(p)])),
    modeId: mode.id,
    testId: road.id,
    speedKmh: Math.min(road.speedRangeKmh.max, Math.max(road.speedRangeKmh.min, mode.referenceSpeedKmh)),
    amplitudeMm: 15,
    view: 'road',
    xray: false,
    motion: 3,
    paints: Object.fromEntries(platforms.map((p) => [p.id, bodyFor(p.id).paints[0]!.hex])),
  }
}

const BENCH_KEY = 'suspension-lab.bench.v1'
const RUNS_KEY = 'suspension-lab.runs.v1'

function read<T>(key: string, schema: z.ZodType<T>, fallback: () => T): T {
  try {
    const parsed = schema.safeParse(JSON.parse(localStorage.getItem(key) ?? 'null'))
    return parsed.success ? parsed.data : fallback()
  } catch {
    // Storage blocked or unreadable: start fresh.
    return fallback()
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private browsing or a full quota: the bench still works, it just won't be remembered.
  }
}

export const loadBench = () => read(BENCH_KEY, benchSchema, freshBench)
export const saveBench = (bench: Bench) => write(BENCH_KEY, bench)
/** Drops any entry that no longer parses instead of losing the whole log. */
export const loadRuns = (): Run[] =>
  read(RUNS_KEY, z.array(z.unknown()), () => []).flatMap((entry) => {
    const run = runSchema.safeParse(entry)
    return run.success ? [run.data] : []
  })
export const saveRuns = (runs: Run[]) => write(RUNS_KEY, runs)

/** Only run on explicit request. Check actual coupled response before changing stop geometry. */
export function testedBaseline(
  p: Platform,
  s: Setup,
  m: Mode,
  test: Test,
  speed: number,
  amplitude: number,
) {
  const initial = baseline(p, s, m)
  const score = (candidate: Setup) => {
    const frames = runTest(candidate, test, speed, amplitude, m.targets.minSafeEffectiveZeta)
    return evaluate(candidate, m, frames)
  }
  const ratings = score(initial)
  const missed = ratings.filter((r) => r.status !== 'pass')
  if (!missed.length || missed.some((r) => !r.id.endsWith('-min-zeta'))) return initial

  // Sample successively shorter model stops on the affected axles. Do not assume
  // the response is monotone or replace the baseline with an unverified fix.
  const bounds = p.sliderBounds.bumpStopLengthMm
  for (const fraction of [0.25, 0.5, 0.75, 1]) {
    const candidate = { ...initial }
    for (const side of ['front', 'rear'] as const) {
      if (!missed.some((r) => r.id === side + '-min-zeta')) continue
      const axle = initial[side]
      const steps = Math.ceil(((axle.stopMm - bounds.min) * fraction) / bounds.step)
      candidate[side] = { ...axle, stopMm: Math.max(bounds.min, axle.stopMm - steps * bounds.step) }
    }
    if (score(candidate).every((r) => r.status === 'pass')) return candidate
  }
  return initial
}
