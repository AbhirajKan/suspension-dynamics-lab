import type { Setup } from '../state/setup'
import { bump } from '../physics/bumpStop'
import { staticModal } from '../physics/staticModal'

type SyncRegime = ReturnType<typeof staticModal>['regime']
const regimeLabels: Record<SyncRegime, string> = {
  'flat-ride': 'Flat ride',
  neutral: 'Neutral',
  'pitch-prone': 'Pitch prone',
}

function format(value: number, digits = 1): string {
  return Number.isFinite(value) ? value.toFixed(digits) : '—'
}

function syncExplanation(regime: SyncRegime, syncKmh: number | null): string {
  if (syncKmh === null)
    return 'Flat-ride sync does not occur because the rear frequency does not exceed the front.'
  if (regime === 'neutral')
    return 'The frequencies are nearly equal, so the predicted sync speed is very high.'
  return 'The higher rear frequency lets the rear axle catch up with the front at the predicted speed.'
}

function MetricRow({
  label,
  unit,
  front,
  rear,
}: {
  label: string
  unit: string
  front: string
  rear: string
}) {
  return (
    <tr className="border-t border-slate-700/60">
      <th scope="row" className="py-1.5 pr-3 font-normal text-slate-300">
        {label} <span className="text-slate-500">({unit})</span>
      </th>
      <td className="py-1.5 pr-3 text-right tabular-nums text-white">{front}</td>
      <td className="py-1.5 text-right tabular-nums text-white">{rear}</td>
    </tr>
  )
}

function ResponseCurves({ setup }: { setup: Setup }) {
  const modal = staticModal(setup)
  const ends = ['front', 'rear'] as const
  const colors = ['#32e6ce', '#ff9955']
  const stops = ends.map((side) => bump(setup[side], setup.full, modal[side], 0))
  const limit = Math.max(30, ...stops.map((s) => Math.ceil((s.freeMm + 20) / 10) * 10))
  const curves = ends.map((side) =>
    Array.from({ length: 101 }, (_, i) =>
      bump(setup[side], setup.full, modal[side], (i * limit) / 100000),
    ),
  )
  function plot(key: 'force' | 'zeta', label: string) {
    const top = Math.max(0.01, ...curves.flat().map((s) => s[key]))
    return (
      <figure>
        <figcaption>
          {label} <small>0–{limit} mm wheel travel</small>
        </figcaption>
        <svg viewBox="0 0 290 82" role="img" aria-label={label}>
          {[10, 39, 68].map((y, i) => (
            <g key={y}>
              <line
                x1="40"
                x2="287"
                y1={y}
                y2={y}
                stroke="#2a3848"
                strokeDasharray={i === 2 ? undefined : '3 3'}
              />
              <text x="34" y={y + 4} textAnchor="end" fill="#9caec3" fontSize="11">
                {((top * (1 - i / 2)) / (key === 'force' ? 1000 : 1)).toFixed(key === 'force' ? 1 : 2)}
              </text>
            </g>
          ))}
          {curves.map((curve, index) => (
            <polyline
              key={index}
              fill="none"
              stroke={colors[index]}
              strokeWidth="1.9"
              points={curve
                .map((point, i) => `${40 + 2.47 * i},${68 - (58 * point[key]) / top}`)
                .join(' ')}
            />
          ))}
        </svg>
      </figure>
    )
  }
  return (
    <div className="curves">
      <h3>MCU response</h3>
      <div className="travel">
        {stops.map((s, i) => (
          <div key={i} style={{ color: colors[i] }}>
            {ends[i]} · {format(s.freeMm)} mm {s.contact ? '(contact)' : 'free'}
          </div>
        ))}
      </div>
      {plot('force', 'Stop force (kN)')}
      {plot('zeta', 'Effective ζ')}
    </div>
  )
}

export default function MetricsPanel({ setup }: { setup: Setup }) {
  const metrics = staticModal(setup)
  const regime = metrics.regime
  const frontColor = '#32e6ce'
  const rearColor = '#ff9955'

  return (
    <section
      aria-label="Suspension telemetry"
      className="space-y-3 rounded-lg border border-slate-700 bg-[#101720] p-3 text-white"
    >
      <div>
        <h2 className="text-sm font-semibold">Suspension telemetry</h2>
        <p className="mt-0.5 text-[11px] text-slate-400">Live static and bump-stop response</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="text-[11px] text-slate-400">
              <th scope="col" className="pb-1.5 pr-3 font-normal">
                Metric
              </th>
              <th
                scope="col"
                className="pb-1.5 pr-3 text-right font-semibold"
                style={{ color: frontColor }}
              >
                Front
              </th>
              <th scope="col" className="pb-1.5 text-right font-semibold" style={{ color: rearColor }}>
                Rear
              </th>
            </tr>
          </thead>
          <tbody>
            <MetricRow
              label="Corner sprung mass"
              unit="kg"
              front={format(metrics.front.mass)}
              rear={format(metrics.rear.mass)}
            />
            <MetricRow
              label="Wheel rate"
              unit="N/mm"
              front={format(metrics.front.kw / 1000, 2)}
              rear={format(metrics.rear.kw / 1000, 2)}
            />
            <MetricRow
              label="Ride rate"
              unit="N/mm"
              front={format(metrics.front.kr / 1000, 2)}
              rear={format(metrics.rear.kr / 1000, 2)}
            />
            <MetricRow
              label="Ride frequency"
              unit="Hz"
              front={format(metrics.front.hz, 2)}
              rear={format(metrics.rear.hz, 2)}
            />
            <MetricRow
              label="Damped ride frequency"
              unit="Hz"
              front={format(metrics.front.dampedHz, 2)}
              rear={format(metrics.rear.dampedHz, 2)}
            />
            <MetricRow
              label="Static sag"
              unit="mm"
              front={format(metrics.front.sagMm)}
              rear={format(metrics.rear.sagMm)}
            />
            <MetricRow
              label="Damping coefficient"
              unit="N·s/m"
              front={format(metrics.front.c, 0)}
              rear={format(metrics.rear.c, 0)}
            />
          </tbody>
        </table>
      </div>

      <div className="rounded-md border border-slate-700/60 bg-[#0c131b] p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold">Maurice Olley pitch sync</h3>
          <span className="rounded-full border border-slate-600 px-2 py-0.5 text-[10px] text-slate-200">
            {regimeLabels[regime]}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
          <div>
            <div className="text-slate-400">Frequency ratio</div>
            <div className="mt-0.5 tabular-nums">{format(metrics.ratio, 3)}</div>
          </div>
          <div>
            <div className="text-slate-400">Pitch-sync speed</div>
            <div className="mt-0.5 tabular-nums">
              {metrics.syncKmh === null ? 'Not available' : `${format(metrics.syncKmh)} km/h`}
            </div>
          </div>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
          {syncExplanation(regime, metrics.syncKmh)}
        </p>
      </div>

      <ResponseCurves setup={setup} />
    </section>
  )
}
