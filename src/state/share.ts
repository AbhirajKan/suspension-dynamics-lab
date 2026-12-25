import { z } from 'zod'
import { platforms, roads } from '../data'
import { conditionsSchema, setupSchema, TESTS, type Bench } from './bench'
import { staticModal } from '../physics/staticModal'
import { SIDES } from '../physics/analysis'
import { defaults } from './setup'

const snapshot = conditionsSchema
  .extend({
    version: z.literal(1),
    platformId: z.string(),
    setup: setupSchema,
    hold: z.boolean(),
  })
  .strict()
export type Snapshot = z.infer<typeof snapshot>

export function serialize(b: Bench) {
  return JSON.stringify({
    version: 1,
    platformId: b.platformId,
    setup: b.cars[b.platformId].setup,
    hold: b.hold ?? true,
    ...conditionsSchema.parse(b),
  })
}

// A shared file is untrusted. Bound all solver inputs before allowing it onto the bench.
export function parseSnapshot(raw: string): Snapshot | null {
  if (raw.length > 12000) return null
  try {
    const value = snapshot.parse(JSON.parse(raw))
    const p = platforms.find((p) => p.id === value.platformId)
    const test = TESTS.find((t) => t.id === value.testId)!
    const s = value.setup
    const inRange = (n: number, b: { min: number; max: number }) => n >= b.min && n <= b.max
    if (!p || !p.rearSuspensionLayouts.some((l) => l.id === s.layout)) return null
    const stock = defaults(p)
    const b = p.sliderBounds
    if (
      s.baseMm !== stock.baseMm ||
      s.inertia !== stock.inertia ||
      !inRange(s.massKg, b.massKg) ||
      !inRange(s.frontPct, b.frontWeightPercent)
    )
      return null
    if (
      !roads.some((r) => r.loopable && inRange(value.speedKmh, r.speedRangeKmh)) ||
      (test.kind === 'road' && !inRange(value.speedKmh, test.road.speedRangeKmh))
    )
      return null
    for (const side of SIDES) {
      const a = s[side]
      if (
        a.unsprung !== stock[side].unsprung ||
        !inRange(a.spring, side === 'front' ? b.springRateFrontNmm : b.springRateRearNmm) ||
        !inRange(a.tyre, b.tyreRateNmm) ||
        !inRange(a.stiffness, b.mcuStiffnessNmm) ||
        !inRange(a.dropMm, b.loweringDropMm) ||
        !inRange(a.stopMm, b.bumpStopLengthMm) ||
        !inRange(a.packerMm, b.packerMm) ||
        !inRange(a.strokeMm, { min: 20, max: 200 }) ||
        !inRange(a.zeta, { min: 0.001, max: 30 }) ||
        ![a.springMR, a.damperMR].every((x) => x >= 0.5 && x <= 1.1)
      )
        return null
    }
    const modal = staticModal(s)
    if (SIDES.some((side) => modal[side].c > 40000)) return null
    return value
  } catch {
    return null
  }
}
