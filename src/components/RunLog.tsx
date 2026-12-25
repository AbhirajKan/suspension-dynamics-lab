import { PageLink } from '../lib/navigation'
import { Download, Trash2 } from 'lucide-react'
import { platforms } from '../data'
import { download } from '../lib/download'
import { plain } from '../lib/scale'
import type { Run } from '../state/bench'
import Status from './Status'

type Props = {
  runs: Run[]
  onLoad: (run: Run) => void
  onReference: (run: Run) => void
  onRename: (id: string, name: string) => void
  onDelete: (id: string) => void
}

const metrics = [
  'Springs', 'Damping ζ', 'Frequency', 'Free travel', 'Lowest ζ', 'Tyre load variation',
  'Lowest tyre load', 'Body RMS', 'Targets',
] as const

const when = new Intl.DateTimeFormat('en-AU', { dateStyle: 'medium', timeStyle: 'short' })
const quote = (value: string | number) =>
  `"${String(value)
    .replaceAll('"', '""')
    .replace(/^([=+\-@])/, "'$1")}"`

function toCsv(runs: Run[]): string {
  const head =
    'run,time,car,test,mode,targets_met,front_valving,rear_valving,front_bump_scale,front_rebound_scale,rear_bump_scale,rear_rebound_scale,front_spring_nmm,rear_spring_nmm,front_zeta,rear_zeta,front_drop_mm,rear_drop_mm,front_hz,rear_hz,front_free_mm,rear_free_mm,front_min_zeta,rear_min_zeta,cplv_rms_pct,front_cplv_pct,rear_cplv_pct,lowest_tyre_load_pct,heave_rms_g,pitch_range_deg'
  const rows = runs.map((r) => {
    const { setup: s, result: x } = r
    const text = [
      r.name,
      r.at,
      r.platformId,
      r.test + (r.override ? ' (override)' : ''),
      r.mode,
      `${x.met} of ${x.of}`,
      s.front.profile ?? s.valving,
      s.rear.profile ?? s.valving,
    ].map(quote)
    const numbers = [
      s.front.bumpScale ?? 1,
      s.front.reboundScale ?? 1,
      s.rear.bumpScale ?? 1,
      s.rear.reboundScale ?? 1,
      s.front.spring,
      s.rear.spring,
      s.front.zeta,
      s.rear.zeta,
      s.front.dropMm,
      s.rear.dropMm,
      x.frontHz,
      x.rearHz,
      x.frontFreeMm,
      x.rearFreeMm,
      x.frontMinZeta,
      x.rearMinZeta,
      ...[x.cplvRms, x.frontCplv, x.rearCplv].map((v) => (v === undefined ? null : v * 100)),
      x.minLoad * 100,
      x.heaveRmsG,
      x.pitchDeg,
    ].map((n) => (n === null ? '' : Number(n.toFixed(4))))
    return [...text, ...numbers].join(',')
  })
  return [head, ...rows].join('\n')
}

export default function RunLog({ runs, onLoad, onReference, onRename, onDelete }: Props) {
  return (
    <section className="page" aria-labelledby="runs-title">
      <header className="split">
        <div>
          <h2 id="runs-title">Run log</h2>
          <p>Runs are kept in this browser only. Paired figures are front / rear.</p>
        </div>
        {runs.length > 0 && (
          <button
            className="quiet"
            onClick={() => download('suspension-runs.csv', 'text/csv', toCsv(runs))}
          >
            <Download /> Export CSV
          </button>
        )}
      </header>
      {runs.length === 0 ? (
        <p className="empty">
          Nothing logged yet. Set the car up on the <PageLink to="bench">bench</PageLink>, then choose
          “Log this run”.
        </p>
      ) : (
        <div className="scroll">
          <table className="plain runs">
            <thead>
              <tr>
                <th scope="col">Run</th>
                <th scope="col">Test</th>
                {metrics.map(label => <th key={label} scope="col">{label}</th>)}
                <th scope="col">
                  <span className="sr">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id}>
                  <th scope="row">
                    <input
                      aria-label="Run name"
                      maxLength={80}
                      value={r.name}
                      onChange={(e) => onRename(r.id, e.target.value)}
                    />
                    <small>
                      {platforms.find((p) => p.id === r.platformId)?.chassisCode},{' '}
                      {when.format(new Date(r.at))}
                    </small>
                  </th>
                  <td>
                    {r.test}
                    <small>
                      {r.mode}
                      {r.override && ' · Override'}
                      {!r.conditions && ' · Setup only'}
                    </small>
                  </td>
                  <td data-metric={metrics[0]}>
                    {Number(r.setup.front.spring.toFixed(1))} /{' '}
                    {Number(r.setup.rear.spring.toFixed(1))} <small>N/mm</small>
                  </td>
                  <td data-metric={metrics[1]}>
                    {r.setup.front.zeta.toFixed(2)} / {r.setup.rear.zeta.toFixed(2)}
                  </td>
                  <td data-metric={metrics[2]}>
                    {r.result.frontHz.toFixed(2)} / {r.result.rearHz.toFixed(2)} <small>Hz</small>
                  </td>
                  <td data-metric={metrics[3]}>
                    {plain(r.result.frontFreeMm, 0)} / {plain(r.result.rearFreeMm, 0)}{' '}
                    <small>mm</small>
                  </td>
                  <td data-metric={metrics[4]}>
                    {r.result.frontMinZeta.toFixed(2)} / {r.result.rearMinZeta.toFixed(2)}
                  </td>
                  <td data-metric={metrics[5]}>
                    {r.result.frontCplv !== undefined && r.result.rearCplv !== undefined
                      ? `${(100 * r.result.frontCplv).toFixed(1)} / ${(100 * r.result.rearCplv).toFixed(1)}%`
                      : r.result.cplvRms === undefined
                        ? '—'
                        : `Max ${(100 * r.result.cplvRms).toFixed(1)}%`}
                  </td>
                  <td data-metric={metrics[6]}>{(r.result.minLoad * 100).toFixed(0)}%</td>
                  <td data-metric={metrics[7]}>{r.result.heaveRmsG.toFixed(3)} g</td>
                  <td data-metric={metrics[8]}>
                    <Status status={r.result.status} text={`${r.result.met} of ${r.result.of}`} />
                    <small>{r.mode}</small>
                  </td>
                  <td className="actions">
                    <button className="quiet" onClick={() => onLoad(r)}>
                      Load
                    </button>
                    <button className="quiet" onClick={() => onReference(r)}>
                      Compare
                    </button>
                    <button
                      className="quiet"
                      aria-label={`Delete ${r.name}`}
                      onClick={() => onDelete(r.id)}
                    >
                      <Trash2 />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
