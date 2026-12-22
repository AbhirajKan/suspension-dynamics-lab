import { useMemo, useState } from 'react'
import type { Kit, Mode, Platform } from '../types'
import { G } from '../physics/units'
import { resultOf, runTest, type Test } from '../state/bench'
import { fitKit, kitTitle, type Setup } from '../state/setup'
import Status from './Status'

const TYPES: Record<Kit['type'], string> = {
  coilover: 'Coilover',
  has: 'Height-adjustable springs',
  'spring-damper': 'Springs and dampers',
}
const EDC: Record<Kit['retainsEdc'], string> = {
  yes: 'Keeps EDC',
  no: 'Loses EDC',
  na: 'No EDC on this car',
}
const REVERSE: Record<Kit['reversible'], string> = {
  yes: 'Reversible',
  partial: 'Partly reversible',
  no: 'Not reversible',
}
const money = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
})
const NONE = { type: 'all', edc: 'all', reversible: 'all', stops: 'all', layout: 'all', price: '' }
type Filters = typeof NONE
type Sort = 'match' | 'price' | 'soft'

type Props = {
  platform: Platform
  setup: Setup
  kits: Kit[]
  mode: Mode
  test: Test
  speedKmh: number
  amplitudeMm: number
  onLoad: (kit: Kit) => void
  onReference: (kit: Kit) => void
}

export default function KitBench({
  platform,
  setup,
  kits,
  mode,
  test,
  speedKmh,
  amplitudeMm,
  onLoad,
  onReference,
}: Props) {
  const [filters, setFilters] = useState<Filters>(NONE)
  const [sort, setSort] = useState<Sort>('match')
  const results = useMemo(
    () =>
      new Map(
        kits.map((kit) => {
          const fitted = fitKit(platform, setup, kit)
          const frames = runTest(fitted, test, speedKmh, amplitudeMm, mode.targets.minSafeEffectiveZeta)
          return [kit.id, resultOf(fitted, mode, frames)] as const
        }),
      ),
    [kits, platform, setup, mode, test, speedKmh, amplitudeMm],
  )
  const shown = useMemo(() => {
    const cap = filters.price === '' ? Infinity : Number(filters.price)
    const rank = (kit: Kit) => results.get(kit.id)!.met
    return kits
      .filter(
        (kit) =>
          (filters.type === 'all' || kit.type === filters.type) &&
          (filters.edc === 'all' || kit.retainsEdc === filters.edc) &&
          (filters.reversible === 'all' || kit.reversible === filters.reversible) &&
          (filters.stops === 'all' || kit.includesBumpStops === (filters.stops === 'yes')) &&
          (filters.layout === 'all' || kit.rearLayoutId === filters.layout) &&
          kit.priceAud <= cap,
      )
      .sort((a, b) =>
        sort === 'price'
          ? a.priceAud - b.priceAud
          : sort === 'soft'
            ? results.get(a.id)!.frontHz - results.get(b.id)!.frontHz
            : rank(b) - rank(a) || a.priceAud - b.priceAud,
      )
  }, [kits, filters, sort, results])

  const pick = (key: keyof Filters, label: string, options: [string, string][]) => (
    <label>
      {label}
      <select value={filters[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <section className="page kits" aria-labelledby="kits-title">
      <header>
        <h2 id="kits-title">Kits for the {platform.displayName}</h2>
        <p>
          Every kit has been run on {test.name}
          {test.kind === 'road' ? ` at ${speedKmh} km/h` : ''} and marked against the{' '}
          {mode.name.toLowerCase()} targets, at its recommended ride height and default damping, on your
          car’s current mass and tyres.
        </p>
      </header>
      <div className="filters">
        {pick('type', 'Kit type', [
          ['all', 'All types'],
          ...(Object.entries(TYPES) as [string, string][]),
        ])}
        {platform.dampers.hasAdaptiveDampers &&
          pick('edc', 'EDC', [
            ['all', 'Any'],
            ['yes', 'Keeps EDC'],
            ['no', 'Loses EDC'],
          ])}
        {pick('reversible', 'Reversible', [
          ['all', 'Any'],
          ...(Object.entries(REVERSE) as [string, string][]),
        ])}
        {pick('stops', 'Bump stops', [
          ['all', 'Any'],
          ['yes', 'Included'],
          ['no', 'Not included'],
        ])}
        {platform.rearSuspensionLayouts.length > 1 &&
          pick('layout', 'Rear layout', [
            ['all', 'Any'],
            ...platform.rearSuspensionLayouts.map((l): [string, string] => [l.id, l.label]),
          ])}
        <label>
          Budget, AUD
          <input
            type="number"
            min="0"
            step="100"
            inputMode="numeric"
            placeholder="Any"
            value={filters.price}
            onChange={(e) => setFilters({ ...filters, price: e.target.value })}
          />
        </label>
        <label>
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="match">Targets met</option>
            <option value="price">Price, low to high</option>
            <option value="soft">Front frequency, soft to stiff</option>
          </select>
        </label>
        <button className="quiet" onClick={() => setFilters(NONE)}>
          Clear filters
        </button>
      </div>
      <p aria-live="polite" className="count">
        {shown.length} of {kits.length} kits
      </p>
      {shown.length === 0 ? (
        <p className="empty">No kit matches those filters. Clear one to see more.</p>
      ) : (
        <ul className="kit-list">
          {shown.map((kit) => {
            const r = results.get(kit.id)!
            const layout = platform.rearSuspensionLayouts.find((l) => l.id === kit.rearLayoutId)
            const pair = (front: number, rear: number, digits: number) => (
              <>
                <span>
                  <i className="key front" /> {front.toFixed(digits)}
                </span>
                <span>
                  <i className="key rear" /> {rear.toFixed(digits)}
                </span>
              </>
            )
            return (
              <li key={kit.id}>
                <div className="kit-name">
                  <h3>{kitTitle(kit)}</h3>
                  <p>
                    {[
                      TYPES[kit.type],
                      kit.partNumber && `part ${kit.partNumber}`,
                      platform.dampers.hasAdaptiveDampers && EDC[kit.retainsEdc],
                      REVERSE[kit.reversible],
                      kit.includesBumpStops ? 'Stops included' : 'Reuses OEM stops',
                      platform.rearSuspensionLayouts.length > 1 && layout?.label,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <details>
                    <summary>Notes</summary>
                    <p>{kit.notes}</p>
                    {kit.edcNotes && <p>{kit.edcNotes}</p>}
                  </details>
                </div>
                <dl>
                  <div>
                    <dt>Springs, N/mm</dt>
                    <dd>{pair(kit.springRateFrontNmm, kit.springRateRearNmm, 0)}</dd>
                    <small>
                      {(kit.springRateFrontNmm / G).toFixed(1)} /{' '}
                      {(kit.springRateRearNmm / G).toFixed(1)} kgf/mm
                    </small>
                  </div>
                  <div>
                    <dt>Ride frequency, Hz</dt>
                    <dd>{pair(r.frontHz, r.rearHz, 2)}</dd>
                    <small>ratio {(r.rearHz / r.frontHz).toFixed(2)}</small>
                  </div>
                  <div>
                    <dt>Free travel, mm</dt>
                    <dd>{pair(r.frontFreeMm, r.rearFreeMm, 0)}</dd>
                    <small>
                      {kit.recommendedDropFrontMm !== undefined
                        ? `at ${kit.recommendedDropFrontMm} / ${kit.recommendedDropRearMm ?? 0} mm lower`
                        : 'at stock height'}
                    </small>
                  </div>
                  <div>
                    <dt>Lowest ζ in the run</dt>
                    <dd>{pair(r.frontMinZeta, r.rearMinZeta, 2)}</dd>
                    <small>{mode.targets.minSafeEffectiveZeta.toFixed(2)} is the floor</small>
                  </div>
                </dl>
                <div className="kit-buy">
                  <b>{money.format(kit.priceAud)}</b>
                  <Status
                    status={r.status}
                    text={
                      r.met === r.of
                        ? `All ${r.of} targets met`
                        : `${r.met} of ${r.of} met, ${r.status === 'warning' ? 'some off' : 'rest close'}`
                    }
                  />
                  <button aria-label={`Fit ${kitTitle(kit)} to the car`} onClick={() => onLoad(kit)}>
                    Fit to car
                  </button>
                  <button aria-label={`Compare with ${kitTitle(kit)}`} onClick={() => onReference(kit)}>
                    Compare
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
