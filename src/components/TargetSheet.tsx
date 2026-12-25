import { SlidersHorizontal, Wrench } from 'lucide-react'
import { limits } from '../physics/modeEvaluator'
import type { Fix, Rating } from '../physics/modeEvaluator'
import type { Setup } from '../state/setup'
import type { Mode } from '../types'
import Status from './Status'

const LABELS: Record<Rating['id'], string> = {
  'front-hz': 'Front ride frequency',
  'rear-hz': 'Rear ride frequency',
  ratio: 'Rear to front frequency',
  'front-zeta': 'Front damping ratio',
  'rear-zeta': 'Rear damping ratio',
  'front-free': 'Front free travel',
  'front-min-zeta': 'Front lowest ζ in this run',
  'rear-free': 'Rear free travel',
  'rear-min-zeta': 'Rear lowest ζ in this run',
}

function Gauge({ rating }: { rating: Rating }) {
  const { scale, n } = rating
  const floor = scale.kind === 'floor'
  const low = floor ? scale.caution : scale.band.min - scale.band.cautionMargin
  const high = floor ? scale.pass * 1.9 : scale.band.max + scale.band.cautionMargin
  const pad = (high - low) * 0.35
  const from = floor ? Math.min(0, n ?? 0) : low - pad
  const to = floor ? high : high + pad
  const at = (v: number) => `${Math.min(99, Math.max(1, (100 * (v - from)) / (to - from)))}%`
  const okFrom = floor ? scale.pass : scale.band.min
  const okTo = floor ? to : scale.band.max
  const outside = n !== null && (n < from || n > to)
  return (
    <div className="gauge" aria-hidden="true">
      <span className="near" style={{ left: at(low), right: `calc(100% - ${at(floor ? to : high)})` }} />
      <span className="ok" style={{ left: at(okFrom), right: `calc(100% - ${at(okTo)})` }} />
      {!floor && <span className="ideal" style={{ left: at(scale.band.ideal) }} />}
      {n !== null && <span className={`needle ${outside ? 'outside' : ''}`} style={{ left: at(n) }} />}
    </div>
  )
}

type Props = {
  mode: Mode
  ratings: Rating[]
  fixes: Map<Rating['id'], Fix>
  setup: Setup
  fitted: boolean
  override: boolean
  atBaseline: boolean
  onFix: (fix: Fix) => void
  onBaseline: () => void
}

export default function TargetSheet({
  mode,
  ratings,
  fixes,
  setup,
  fitted,
  override,
  atBaseline,
  onFix,
  onBaseline,
}: Props) {
  const met = ratings.filter((r) => r.status === 'pass').length
  return (
    <section className="panel targets" aria-labelledby="targets-title">
      <header>
        <h2 id="targets-title">{mode.name} targets</h2>
        <b>
          {met} of {ratings.length} in range
        </b>
      </header>
      {override && <strong>Using a custom test</strong>}
      <p className="verdict">
        {mode.shortSummary} These ranges guide tuning. They cannot certify safety or predict grip.
      </p>
      {fitted && <p>Results reflect the loaded setup. A baseline models different parts.</p>}
      {atBaseline && (
        <p>
          <strong>Simulated baseline</strong> · stops {setup.front.stopMm} / {setup.rear.stopMm} mm,
          nominal drop {setup.front.dropMm} / {setup.rear.dropMm} mm. Verify stroke and bottoming
          clearance before choosing hardware.
        </p>
      )}
      {atBaseline &&
        limits(ratings).map((reason) => (
          <p className="alert" key={reason}>
            Baseline limit · {reason}
          </p>
        ))}
      <ul>
        {ratings.map((rating) => {
          const fix = fitted || atBaseline ? null : fixes.get(rating.id)
          const first = fix && [...fixes.values()].find((f) => f.text === fix.text) === fix
          return (
            <li key={rating.id} title={`Target ${rating.target}. ${rating.reason}`}>
              <div className="line">
                <span>{LABELS[rating.id]}</span>
                <b>{rating.value}</b>
              </div>
              <Gauge rating={rating} />
              {rating.status !== 'pass' && (
                <div className="line">
                  <Status status={rating.status} />
                  {first && fix && (
                    <button className="fix" onClick={() => onFix(fix)}>
                      <Wrench aria-hidden="true" /> {fix.text}
                    </button>
                  )}
                </div>
              )}
              <small>{rating.target}</small>
            </li>
          )
        })}
      </ul>
      <p className="note">
        The simulated baseline changes springs, damping, stops, packers and height as needed. These are
        hypothetical parts. Do not cut stops to match the model.
      </p>
      <button className="wide" disabled={atBaseline} onClick={onBaseline}>
        <SlidersHorizontal /> Load the {mode.name.toLowerCase()} baseline
      </button>
    </section>
  )
}
