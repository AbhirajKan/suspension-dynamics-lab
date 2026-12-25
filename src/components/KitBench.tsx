import { useEffect, useMemo, useState } from 'react'
import type { Kit, Mode, Platform } from '../types'
import { G } from '../physics/units'
import { overridden, TESTS, type Test } from '../state/bench'
import { kitTitle, type Setup } from '../state/setup'
import { catalogue, roadMode, trackMode, type Results } from '../state/catalogue'
import { modes } from '../data'
import KitIdentity from './KitIdentity'

const roadName = TESTS.find((t) => t.id === roadMode.defaultRoadProfileId)!.name
const trackName = TESTS.find((t) => t.id === trackMode.defaultRoadProfileId)!.name

const TYPES: Record<Kit['type'], string> = {
  springs: 'Lowering springs',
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
type Sort = 'road' | 'track' | 'match' | 'price' | 'soft'

type Props = {
  platform: Platform
  setup: Setup
  kits: Kit[]
  mode: Mode
  test: Test
  speedKmh: number
  amplitudeMm: number
  simple: boolean
  selected: string[]
  select: (ids: string[]) => void
  changeMode: (mode: Mode) => void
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
  simple,
  selected,
  select,
  changeMode,
  onLoad,
  onReference,
}: Props) {
  const [filters, setFilters] = useState<Filters>(NONE)
  const [sort, setSort] = useState<Sort>(simple ? 'price' : 'match')
  const [cost, setCost] = useState('')
  const extras = Math.max(0, Number(cost))
  const [results, setResults] = useState<Results | null>(null)
  useEffect(() => {
    const input = { platform, setup, kits, mode, test, speedKmh, amplitudeMm }
    setResults(null)
    const worker = new Worker(new URL('../state/catalogue.worker.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = ({ data }: MessageEvent<Results>) => setResults(data)
    worker.onerror = () => setResults(catalogue(input))
    worker.postMessage(input)
    return () => worker.terminate()
  }, [platform, setup, kits, mode, test, speedKmh, amplitudeMm])
  const shortlist = selected.map((id) => kits.find((k) => k.id === id)!).filter(Boolean)
  const toggle = (k: Kit) =>
    select(selected.includes(k.id) ? selected.filter((id) => id !== k.id) : [...selected, k.id])
  const shown = useMemo(() => {
    if (!results) return []
    const cap = filters.price === '' ? Infinity : Number(filters.price)
    const rank = (kit: Kit) =>
      results.get(kit.id)![sort === 'track' || sort === 'road' ? sort : 'current'].met
    return kits
      .filter(
        (kit) =>
          (filters.type === 'all' || kit.type === filters.type) &&
          (filters.edc === 'all' || kit.retainsEdc === filters.edc) &&
          (filters.reversible === 'all' || kit.reversible === filters.reversible) &&
          (filters.stops === 'all' || kit.includesBumpStops === (filters.stops === 'yes')) &&
          (filters.layout === 'all' || kit.rearLayoutId === filters.layout) &&
          kit.priceAud + extras <= cap,
      )
      .sort((a, b) =>
        sort === 'price'
          ? a.priceAud - b.priceAud
          : sort === 'soft'
            ? results.get(a.id)!.current.frontHz - results.get(b.id)!.current.frontHz
            : rank(b) - rank(a) || a.priceAud - b.priceAud,
      )
  }, [kits, filters, sort, results, extras])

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
          The road score uses {roadName} at {roadMode.referenceSpeedKmh} km/h. The track score uses{' '}
          {trackName} at {trackMode.referenceSpeedKmh} km/h. Scores count vertical response targets
          and cannot predict cornering grip.
        </p>
        <details>
          <summary>How to read scores, prices and photos</summary>
          <p>
            Higher body acceleration can mean a harsher ride. Lower tyre load variation means steadier
            vertical loads. The bench score uses your selected mode and test.
          </p>
          <p>
            Links open the maker or supplier in a new tab. Listing photos come from the matching part
            page. Range photos and examples can show other variants. Suppliers host the images. Confirm
            fitment and included hardware directly.
          </p>
          <p>
            Prices are parts estimates in AUD. Add your quote for fitting, alignment, freight and
            certification below. Check individual EDC canceller costs before purchase. EDC means
            electronic damper control.
          </p>
          <p>
            Check clearance, usable travel and stability control. Rules vary by region. For Victoria,
            see{' '}
            <a
              href="https://transport.vic.gov.au/road-and-active-transport/registration-and-licensing/registration/standard-and-non-standard-vehicle-information/vehicle-standards-information/guide-to-modification-for-motor-vehicles"
              target="_blank"
              rel="noreferrer"
            >
              Transport Victoria’s modification guide
            </a>
            . A simulation cannot establish legality.
          </p>
          <p>
            Stock uses factory mass and tyres. Kits use your mass, weight split and tyres. Damping
            curves, travel and working rates are model inputs. Confirm specs and fitment with a supplier.
          </p>
        </details>
      </header>
      <details className="catalogue-controls" open={!window.matchMedia('(max-width:780px)').matches}>
        <summary>Filters, test and budget</summary>
        <div className="tools kit-mode">
          <label>
            Bench mode{' '}
            <select
              value={mode.id}
              onChange={(e) => changeMode(modes.find((m) => m.id === e.target.value)!)}
            >
              {modes.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <span>
            {overridden(mode, test, speedKmh) && 'Test override · '}
            {test.name} · {test.kind === 'road' ? speedKmh + ' km/h' : '±' + amplitudeMm + ' mm'}
          </span>
          <label>
            Extra costs per kit, AUD{' '}
            <input
              type="number"
              min={0}
              placeholder="0"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
            />
          </label>
        </div>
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
            Total budget, AUD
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
              <option value="match">Bench targets met</option>
              <option value="road">Fast Road targets</option>
              <option value="track">Track targets</option>
              <option value="price">Price, low to high</option>
              <option value="soft">Front frequency, soft to stiff</option>
            </select>
          </label>
          <button className="quiet" onClick={() => setFilters(NONE)}>
            Clear filters
          </button>
        </div>
      </details>
      {results && shortlist.length > 0 && (
        <Shortlist
          platform={platform}
          results={results}
          shortlist={shortlist}
          extras={extras}
          toggle={toggle}
        />
      )}
      {!results ? (
        <p role="status">Running stock and each kit on road and track…</p>
      ) : (
        <>
          <p aria-live="polite" className="count">
            {shown.length} of {kits.length} kits · {selected.length}/3 shortlisted
          </p>
          {selected.length > 0 && (
            <button
              className="jump"
              onClick={() => {
                const el = document.getElementById('shortlist')
                el?.focus()
                el?.scrollIntoView()
              }}
            >
              View shortlist ({selected.length}/3)
            </button>
          )}
          {shown.length === 0 ? (
            <p className="empty">No kit matches those filters. Clear one to see more.</p>
          ) : (
            <ul className="kit-list">
              {shown.map((kit) => {
                const { current: r, road, track } = results.get(kit.id)!
                const delta = 100 * (road.heaveRmsG / results.get('stock')!.road.heaveRmsG - 1)
                const chosen = selected.includes(kit.id)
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
                      <KitIdentity kit={kit} />
                      <p>
                        {[
                          TYPES[kit.type],
                          platform.dampers.hasAdaptiveDampers && EDC[kit.retainsEdc],
                          REVERSE[kit.reversible],
                          kit.includesBumpStops === null
                            ? 'Check stops'
                            : kit.includesBumpStops
                              ? 'Stops included'
                              : 'Reuses OEM stops',
                          platform.rearSuspensionLayouts.length > 1 && layout?.label,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <div className="scores">
                        <b>
                          Road {road.met}/{road.of}
                        </b>
                        <b>
                          Track {track.met}/{track.of}
                        </b>
                      </div>
                      <p>
                        {Math.abs(delta) < 0.5
                          ? 'Similar'
                          : Math.abs(delta).toFixed(0) + '% ' + (delta > 0 ? 'more' : 'less')}{' '}
                        vertical acceleration than stock on the road.
                        {Math.min(r.frontFreeMm, r.rearFreeMm) < 0 && ' Stops compressed at rest.'}
                      </p>
                      {kit.recommendedDropFrontMm !== undefined &&
                        kit.recommendedDropRearMm !== undefined && (
                          <p>
                            Nominal drop {kit.recommendedDropFrontMm} / {kit.recommendedDropRearMm} mm
                            (front / rear).
                            {kit.springRateType === 'published-nominal' &&
                              ' Published rates, estimated stops.'}
                            {kit.springRateType === 'progressive-estimated' &&
                              ' Assumed rates and stops.'}
                            {kit.springRateType === 'custom-typical' && ' Custom rates assumed.'}
                          </p>
                        )}
                      {kit.fitmentNote && <p className="kit-warning">{kit.fitmentNote}</p>}
                      <details>
                        <summary>Notes &amp; assumptions</summary>
                        <p>{kit.notes}</p>
                        {kit.edcNotes && <p>{kit.edcNotes}</p>}
                      </details>
                    </div>
                    <details className="kit-data" open={!simple}>
                      <summary>Bench figures · front / rear</summary>
                      <dl>
                        <div>
                          <dt>
                            Springs, N/mm{' '}
                            {kit.springRateType !== 'linear' && (
                              <strong>
                                {kit.springRateType === 'custom-typical'
                                  ? '· typical'
                                  : kit.springRateType === 'published-nominal'
                                    ? '· nominal'
                                    : '· estimated'}
                              </strong>
                            )}
                          </dt>
                          <dd>{pair(kit.springRateFrontNmm, kit.springRateRearNmm, 1)}</dd>
                          <dd>
                            <small>
                              {(kit.springRateFrontNmm / G).toFixed(1)} /{' '}
                              {(kit.springRateRearNmm / G).toFixed(1)} kgf/mm
                            </small>
                          </dd>
                        </div>
                        <div>
                          <dt>Ride frequency, Hz</dt>
                          <dd>{pair(r.frontHz, r.rearHz, 2)}</dd>
                          <dd>
                            <small>ratio {(r.rearHz / r.frontHz).toFixed(2)}</small>
                          </dd>
                        </div>
                        <div>
                          <dt>Free travel, mm</dt>
                          <dd>{pair(r.frontFreeMm, r.rearFreeMm, 0)}</dd>
                          <dd>
                            <small>
                              {kit.recommendedDropFrontMm !== undefined
                                ? `nominal ${kit.recommendedDropFrontMm} / ${kit.recommendedDropRearMm ?? 0} mm lower`
                                : 'at stock height'}
                            </small>
                          </dd>
                        </div>
                        <div>
                          <dt>Lowest ζ · {mode.name}</dt>
                          <dd>{pair(r.frontMinZeta, r.rearMinZeta, 2)}</dd>
                          <dd>
                            <small>{mode.targets.minSafeEffectiveZeta.toFixed(2)} is the floor</small>
                          </dd>
                        </div>
                      </dl>
                    </details>
                    <div className="kit-buy">
                      <b>≈ {money.format(kit.priceAud + extras)}</b>
                      <small>
                        {extras ? money.format(kit.priceAud) + ' + extras' : 'Parts only'} · Bench{' '}
                        {r.met}/{r.of}
                      </small>
                      <button
                        aria-label={(chosen ? 'Remove' : 'Shortlist') + ' · ' + kitTitle(kit)}
                        className="primary"
                        aria-pressed={chosen}
                        disabled={!chosen && selected.length === 3}
                        onClick={() => toggle(kit)}
                      >
                        {chosen ? 'Remove' : 'Shortlist'}
                      </button>
                      <button aria-label={`Fit to car · ${kitTitle(kit)}`} onClick={() => onLoad(kit)}>
                        Fit to car
                      </button>
                      <button
                        aria-label={`Pin reference · ${kitTitle(kit)}`}
                        onClick={() => onReference(kit)}
                      >
                        Pin reference
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

function Shortlist({
  platform,
  results,
  shortlist,
  extras,
  toggle,
}: {
  platform: Platform
  results: Results
  shortlist: Kit[]
  extras: number
  toggle: (k: Kit) => void
}) {
  return (
    <div
      id="shortlist"
      className="scroll shortlist"
      tabIndex={0}
      role="region"
      aria-label="Compare shortlisted kits"
    >
      <table>
        <caption>Shortlist · {shortlist.length} of 3 · estimates, front / rear</caption>
        <thead>
          <tr>
            <th>Comparison</th>
            <th>Keep stock</th>
            {shortlist.map((k) => (
              <th key={k.id}>
                {kitTitle(k)}
                <button aria-label={'Remove ' + kitTitle(k)} onClick={() => toggle(k)}>
                  Remove
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Parts + entered costs (AUD)</th>
            <td>$0</td>
            {shortlist.map((k) => (
              <td key={k.id}>{money.format(k.priceAud + extras)}</td>
            ))}
          </tr>
          {platform.dampers.hasAdaptiveDampers && (
            <tr>
              <th>Adaptive dampers</th>
              <td>Kept</td>
              {shortlist.map((k) => (
                <td key={k.id}>
                  {EDC[k.retainsEdc]}
                  <small>{k.edcNotes}</small>
                </td>
              ))}
            </tr>
          )}
          <tr>
            <th>Reversibility</th>
            <td>Original</td>
            {shortlist.map((k) => (
              <td key={k.id}>{REVERSE[k.reversible]}</td>
            ))}
          </tr>
          {(['road', 'track'] as const).flatMap((key) => {
            const label = key === 'road' ? 'Road' : 'Track'
            const runs = ['stock', ...shortlist.map((k) => k.id)].map((id) => results.get(id)![key])
            return [
              <tr key={key}>
                <th>{label} targets</th>
                {runs.map((r, i) => (
                  <td key={i}>
                    <b>
                      {r.met}/{r.of}
                    </b>
                    {r.minLoad <= 0 && ' · tyre unloaded'}
                  </td>
                ))}
              </tr>,
              <tr key={key + 'comfort'}>
                <th>{label} · body RMS</th>
                {runs.map((r, i) => (
                  <td key={i}>{r.heaveRmsG.toFixed(3)} g</td>
                ))}
              </tr>,
              <tr key={key + 'control'}>
                <th>{label} · pitch range</th>
                {runs.map((r, i) => (
                  <td key={i}>{r.pitchDeg.toFixed(2)}°</td>
                ))}
              </tr>,
              <tr key={key + 'load'}>
                <th>{label} · load variation</th>
                {runs.map((r, i) => (
                  <td key={i}>
                    {(100 * r.frontCplv!).toFixed(1)} / {(100 * r.rearCplv!).toFixed(1)}%
                  </td>
                ))}
              </tr>,
            ]
          })}
          <tr>
            <th>Free travel</th>
            {['stock', ...shortlist.map((k) => k.id)].map((id) => {
              const r = results.get(id)!.road
              return (
                <td key={id}>
                  {r.frontFreeMm.toFixed(1)} / {r.rearFreeMm.toFixed(1)} mm
                </td>
              )
            })}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
