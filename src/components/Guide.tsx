import { ArrowRight, SlidersHorizontal, Gauge, CarFront } from 'lucide-react'
import { SIDES, type RunSummary } from '../physics/analysis'
import { staticModal } from '../physics/staticModal'
import { G } from '../physics/units'
import type { Setup } from '../state/setup'
import type { ReactNode } from 'react'
import type { Platform } from '../types'
import { PageLink } from '../lib/navigation'

const goals = [
  ['lowering', 'Looks and feel', 'See how lowering affects the ride.', CarFront],
  ['kits', 'Road and track', 'Compare kits over bumps and kerbs.', Gauge],
  ['bench', 'Tune in detail', 'Adjust springs and dampers. Log the results.', SlidersHorizontal],
] as const

export function Start({
  platform,
  setup,
  label,
  picker,
  reset,
}: {
  platform: Platform
  setup: Setup
  label: string
  picker: ReactNode
  reset: ReactNode
}) {
  return (
    <section className="intro">
      <p className="eyebrow">Suspension simulator</p>
      <h2>Choose your car</h2>
      {picker}
      <div className="car-details">
        <p>{label}</p>
        <dl>
          <div>
            <dt>Mass</dt>
            <dd>{setup.massKg.toLocaleString('en-AU')} kg</dd>
          </div>
          <div>
            <dt>Front weight</dt>
            <dd>{setup.frontPct}%</dd>
          </div>
          <div>
            <dt>Wheelbase</dt>
            <dd>{platform.massAndDimensions.wheelbaseMm.toLocaleString('en-AU')} mm</dd>
          </div>
        </dl>
      </div>
      {reset}
    </section>
  )
}

export function Goals({ compare }: { compare: () => void }) {
  return (
    <section className="goals" aria-labelledby="goals-title">
      <h2 id="goals-title">What do you want to try?</h2>
      <div>
        {goals.map(([id, title, description, Icon]) => (
          <PageLink to={id} key={id} onClick={id === 'kits' ? compare : undefined}>
            <Icon aria-hidden="true" />
            <span>
              <strong>{title}</strong>
              {description}
            </span>
            <ArrowRight aria-hidden="true" />
          </PageLink>
        ))}
      </div>
    </section>
  )
}

export function Drop({
  setup: s,
  max,
  change,
}: {
  setup: Setup
  max: number
  change: (next: Setup) => void
}) {
  const drop = (dropMm: number) =>
    change({ ...s, front: { ...s.front, dropMm }, rear: { ...s.rear, dropMm } })
  return (
    <section className="drop">
      <label htmlFor="lower">
        <strong>Lower both ends</strong>{' '}
        <b>
          {s.front.dropMm === s.rear.dropMm ? s.front.dropMm : s.front.dropMm + ' / ' + s.rear.dropMm}{' '}
          mm
        </b>
      </label>
      <input
        id="lower"
        type="range"
        min={0}
        max={max}
        value={s.front.dropMm}
        onChange={(e) => drop(e.target.valueAsNumber)}
      />
      <div className="tools">
        {[0, 15, 25, max]
          .filter((n) => n <= max)
          .map((n) => (
            <button
              key={n}
              aria-pressed={s.front.dropMm === n && s.rear.dropMm === n}
              onClick={() => drop(n)}
            >
              {n} mm
            </button>
          ))}
      </div>
      <small>
        {s.full
          ? 'Height changes at the lower mount preserve damper travel.'
          : 'Shorter springs leave less room for bumps. The stops may hold the car higher than requested.'}
      </small>
    </section>
  )
}
const pct = (v: number) => (v * 100).toFixed(0) + '%'
const direction = (now: number, was: number) =>
  now > was * 1.005 ? 'more' : now < was * 0.995 ? 'less' : 'similar'
export function Outcome({
  setup,
  run,
  stock,
  original,
  context,
  override,
  estimated,
}: {
  setup: Setup
  run: RunSummary
  stock: RunSummary
  original: boolean
  estimated: boolean
  context: string
  override: boolean
}) {
  const m = staticModal(setup)
  const worst =
    run.front.stopShare - stock.front.stopShare >= run.rear.stopShare - stock.rear.stopShare
      ? 'front'
      : 'rear'
  const change = run[worst].stopShare - stock[worst].stopShare
  const preloaded = SIDES.some((side) => m[side].freeMm < 0)
  const impossible = SIDES.some((side) => m[side].stopLoad >= m[side].mass * G)
  const lift = SIDES.some((side) => run[side].minLoad <= 0)
  const more = direction(run.heaveRmsG, stock.heaveRmsG)
  const pitch = direction(run.pitchRangeDeg, stock.pitchRangeDeg)
  const title = impossible
    ? 'Outside the model’s range'
    : original
      ? 'Stock is a sensible starting point'
      : change > 0.005
        ? `More time on the ${worst} bump stop · ${pct(stock[worst].stopShare)} → ${pct(run[worst].stopShare)}`
        : preloaded
          ? 'The bump stops already carry load at rest'
          : lift
            ? 'A tyre unloads completely on this test'
            : more === 'more'
              ? 'Expect a firmer ride over bumps'
              : pitch === 'more'
                ? 'More nose-to-tail rocking'
                : more === 'less'
                  ? 'Less vertical acceleration than stock'
                  : 'Similar vertical acceleration to stock'
  return (
    <section
      className={'outcome panel' + (preloaded || change > 0.005 ? ' caution' : '')}
      aria-label="Compared with stock"
    >
      <p className="eyebrow">
        {override && <strong>Test override · </strong>}
        {context}
      </p>
      <h2 aria-live="polite">{title}</h2>
      {estimated && (
        <p>
          Illustrative kit model. Verify rates, damper curves and travel before relying on these
          estimates.
        </p>
      )}
      {impossible ? (
        <p>
          The stops alone would support the entire sprung load. Reduce lowering, packers or stop
          length before interpreting results.
        </p>
      ) : (
        <>
          <div className="readings">
            <details>
              <summary>
                Ride comfort{' '}
                <span>
                  {original
                    ? 'Use this ride as your reference.'
                    : more === 'similar'
                      ? 'Similar vertical motion to stock.'
                      : `Bumps may feel ${more === 'more' ? 'sharper' : 'gentler'} than stock.`}
                </span>
              </summary>
              Body acceleration (RMS) · {stock.heaveRmsG.toFixed(3)} → {run.heaveRmsG.toFixed(3)} g.
              This is a proxy for ride harshness.{' '}
              <PageLink to="learn" hash="#road">
                How speed changes the ride
              </PageLink>
            </details>
            <details>
              <summary>
                Body control{' '}
                <span>
                  {original
                    ? 'Watch how the nose rises and falls.'
                    : `${pitch === 'similar' ? 'Similar' : pitch === 'more' ? 'More' : 'Less'} rocking over bumps ${pitch === 'similar' ? 'to' : 'than'} stock.`}
                </span>
              </summary>
              Pitch range · {stock.pitchRangeDeg.toFixed(2)}° → {run.pitchRangeDeg.toFixed(2)}°.
              Smaller angles mean less rocking.
            </details>
            <details>
              <summary>
                Travel left{' '}
                <span>
                  {preloaded
                    ? 'Stops compressed at rest.'
                    : `${m.front.freeMm.toFixed(1)} mm front · ${m.rear.freeMm.toFixed(1)} mm rear before contact.`}
                </span>
              </summary>
              {SIDES.map((side) => (
                <p key={side}>
                  {side === 'front' ? 'Front' : 'Rear'} · {m[side].freeMm.toFixed(1)} mm clearance,
                  time on stop {pct(stock[side].stopShare)} → {pct(run[side].stopShare)}.
                </p>
              ))}
              Negative clearance means compression at rest. Figures run from stock to your setup.{' '}
              <PageLink to="learn" hash="#travel">
                Understand free travel
              </PageLink>
            </details>
          </div>
          {preloaded && (
            <p>
              Modelled drop after settling · {(setup.front.dropMm - m.front.liftM * 1000).toFixed(1)}{' '}
              mm front / {(setup.rear.dropMm - m.rear.liftM * 1000).toFixed(1)} mm rear.
            </p>
          )}
          {lift && (
            <p className="alert">
              Tyre load reaches zero in this simulation, even if the setup meets its targets.
            </p>
          )}
          <small>
            Bump stops cushion the end of travel. Some contact is normal. Frequent contact can make
            bumps feel sharper.{' '}
            <PageLink to="learn" hash="#travel">
              Why the gap matters
            </PageLink>
          </small>
        </>
      )}
    </section>
  )
}
