import { SlidersHorizontal, Wrench } from 'lucide-react'
import { modes } from '../data'
import type { Fix, Rating } from '../physics/modeEvaluator'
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
  onMode: (mode: Mode) => void
  onFix: (fix: Fix) => void
  onBaseline: () => void
}

export default function TargetSheet({ mode, ratings, fixes, onMode, onFix, onBaseline }: Props) {
  const met = ratings.filter((r) => r.status === 'pass').length
  const status = ratings.some((r) => r.status === 'warning')
    ? 'warning'
    : ratings.some((r) => r.status === 'caution')
      ? 'caution'
      : 'pass'
  return (
    <section className="panel targets" aria-labelledby="targets-title">
      <header>
        <h2 id="targets-title">Targets</h2>
        <Status status={status} text={`${met} of ${ratings.length} met`} />
      </header>
      <div className="segments" role="group" aria-label="Driving mode">
        {modes.map((m) => (
          <button key={m.id} aria-pressed={mode.id === m.id} onClick={() => onMode(m)}>
            {m.name}
          </button>
        ))}
      </div>
      <p className="verdict">{mode.feedbackCopy[`${status}Summary`]}</p>
      <ul>
        {ratings.map((rating) => {
          const fix = fixes.get(rating.id)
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
                  {fix && (
                    <button className="fix" onClick={() => onFix(fix)}>
                      <Wrench aria-hidden="true" /> {fix.text}
                    </button>
                  )}
                </div>
              )}
              <span className="sr">
                Target {rating.target}. {rating.reason}
              </span>
            </li>
          )
        })}
      </ul>
      <button className="wide" onClick={onBaseline}>
        <SlidersHorizontal /> Load the {mode.name.toLowerCase()} baseline
      </button>
    </section>
  )
}
