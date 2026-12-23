import { useEffect, useMemo, useRef, useState } from 'react'
import type { Playback } from '../lib/playback'
import { niceRange, plain } from '../lib/scale'
import { COLORS, SIDE_COLOR } from '../lib/theme'
import { useWidth } from '../lib/useWidth'
import { LOW_SPEED_MMS, SIDES, staticLoadN, type RunSummary, type Side } from '../physics/analysis'
import { bump } from '../physics/bumpStop'
import { frequencyResponse } from '../physics/frequency'
import type { Response } from '../physics/impulse'
import type { SweepMode } from '../physics/rig'
import { staticModal } from '../physics/staticModal'
import type { Setup } from '../state/setup'
import LinePlot, { Legend, type Mark, type Series } from './LinePlot'

type Named<T> = { name: string; value: T } | null
const NAMES: Record<Side, string> = { front: 'Front', rear: 'Rear' }

function Facts({ items }: { items: { label: string; value: string; was?: string | null }[] }) {
  return (
    <dl className="facts">
      {items.map(({ label, value, was }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {value}
            {was && was !== value && <small>was {was}</small>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function ImpulsePanel({
  response,
  reference,
  speedKmh,
}: {
  response: Response
  reference: Named<Response>
  speedKmh: number
}) {
  const series = useMemo<Series[]>(() => {
    const lines = (r: Response, ghost: boolean): Series[] =>
      SIDES.map((side) => ({
        id: `${side}${ghost ? '-ref' : ''}`,
        name: ghost ? `${NAMES[side]}, reference` : NAMES[side],
        color: SIDE_COLOR[side],
        ghost,
        points: r.points.map((p) => [p.t, p[side]] as const),
      }))
    return [...(reference ? lines(reference.value, true) : []), ...lines(response, false)]
  }, [response, reference])
  const values = series.flatMap((s) => s.points.map((p) => p[1]))
  const [min, max] = niceRange(Math.min(...values), Math.max(...values) * 1.15, 5)
  const seconds = (v: number | null, none: string) => (v === null ? none : `${v.toFixed(2)} s`)
  const marks: Mark[] = [
    {
      x: response.arrival.rear,
      label: `Rear axle hits it ${response.delay.toFixed(3)} s after the front`,
    },
  ]
  if (response.convergence !== null) {
    marks.push({ x: response.convergence, label: `In phase at ${response.convergence.toFixed(2)} s` })
  }
  const was = reference?.value
  return (
    <div className="instrument">
      <div className="instrument-head">
        <p>
          Both axles over one 40 mm bump at {speedKmh} km/h. Flat ride means the two lines meet early and
          settle together.
        </p>
        <Legend reference={reference?.name ?? null} />
      </div>
      <LinePlot
        title="Body heave after one bump"
        x={{ min: 0, max: 2, label: 'Time', unit: 's', digits: 2 }}
        y={{ min, max, label: 'Body heave', unit: 'mm', digits: 1 }}
        series={series}
        marks={marks}
        areas={[
          {
            x0: 0,
            x1: 2,
            y0: -response.envelope,
            y1: response.envelope,
            color: COLORS.ink,
            opacity: 0.07,
          },
        ]}
        dots={[
          { x: response.frontPeak.t, y: response.frontPeak.front, color: SIDE_COLOR.front },
          { x: response.rearPeak.t, y: response.rearPeak.rear, color: SIDE_COLOR.rear },
        ]}
        height={320}
      />
      <Facts
        items={[
          {
            label: 'Settled to ±5%',
            value: seconds(response.settled, 'Not within 2 s'),
            was: was && seconds(was.settled, 'not within 2 s'),
          },
          {
            label: 'Axles in phase',
            value: seconds(response.convergence, 'Never'),
            was: was && seconds(was.convergence, 'never'),
          },
          {
            label: 'Front peak',
            value: `${response.frontPeak.front.toFixed(1)} mm`,
            was: was && `${was.frontPeak.front.toFixed(1)} mm`,
          },
          {
            label: 'Rear peak',
            value: `${response.rearPeak.rear.toFixed(1)} mm`,
            was: was && `${was.rearPeak.rear.toFixed(1)} mm`,
          },
        ]}
      />
    </div>
  )
}

export function FrequencyPanel({ setup, reference }: { setup: Setup; reference: Named<Setup> }) {
  const [mode, setMode] = useState<SweepMode>('heave')
  const live = useMemo(() => frequencyResponse(setup, mode), [setup, mode])
  const ref = useMemo(
    () => (reference ? frequencyResponse(reference.value, mode) : null),
    [reference, mode],
  )
  const peak = (points: typeof live, side: Side) => points.reduce((a, b) => (b[side] > a[side] ? b : a))
  const series = useMemo<Series[]>(
    () =>
      [ref, live].flatMap((points, i) =>
        points
          ? SIDES.map((side) => ({
              id: `${side}${i}`,
              name: i === 0 ? `${NAMES[side]}, reference` : NAMES[side],
              color: SIDE_COLOR[side],
              ghost: i === 0,
              points: points.map((p) => [p.hz, p[side]] as const),
            }))
          : [],
      ),
    [live, ref],
  )
  const top = Math.max(...series.flatMap((s) => s.points.map((p) => p[1])))
  const text = (p: (typeof live)[number], side: Side) =>
    `${p[side].toFixed(2)}× at ${p.hz.toFixed(2)} Hz`
  return (
    <div className="instrument">
      <div className="instrument-head">
        <p>
          How much of the road reaches the body at each frequency. Above 1 the car amplifies it, below 1
          it isolates.
        </p>
        <Legend reference={reference?.name ?? null} />
      </div>
      <div className="segments" role="group" aria-label="Excitation">
        {(['heave', 'pitch'] as const).map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>
            {m === 'heave' ? 'Both axles together' : 'Axles opposed'}
          </button>
        ))}
      </div>
      <LinePlot
        title="Body movement per unit of road movement"
        x={{
          min: 0.4,
          max: 10,
          log: true,
          ticks: [0.5, 1, 2, 3, 5, 10],
          label: 'Input frequency',
          unit: 'Hz',
          digits: 2,
        }}
        y={{ min: 0, max: niceRange(0, top, 5)[1], label: 'Body gain', unit: '×', digits: 2 }}
        series={series}
        marks={[{ y: 1, label: 'Body follows the road' }]}
        dots={SIDES.map((side) => ({
          x: peak(live, side).hz,
          y: peak(live, side)[side],
          color: SIDE_COLOR[side],
        }))}
        height={320}
      />
      <Facts
        items={SIDES.map((side) => ({
          label: `${NAMES[side]} resonance`,
          value: text(peak(live, side), side),
          was: ref && text(peak(ref, side), side),
        }))}
      />
      <p className="note">
        Linear response with the bump stops clear. Wheel hop is not modelled, so read this up to about 8
        Hz.
      </p>
    </div>
  )
}

/** The outermost bins also hold everything faster than the scale. */
function speedBand(mms: number): string {
  if (Math.abs(mms) > 475) return `${mms > 0 ? 'Bump' : 'Rebound'} faster than 475 mm/s`
  return `${plain(mms - 12.5, 0)} to ${plain(mms + 12.5, 0)} mm/s`
}

function Histogram({ side, summary }: { side: Side; summary: RunSummary }) {
  const [box, width] = useWidth<HTMLDivElement>(320)
  const [active, setActive] = useState<number | null>(null)
  const { bins } = summary[side].damper
  const height = 210
  const base = height - 38
  const top = Math.max(...bins.map((b) => b.share))
  const slot = (width - 8) / bins.length
  const x = (mms: number) => 4 + ((mms + 500) / 1000) * (width - 8)
  const chosen = active === null ? null : bins[active]!
  return (
    <div className="histogram" ref={box}>
      <h3>
        <i className={`key ${side}`} /> {NAMES[side]}
        <span>
          {chosen
            ? `${speedBand(chosen.mms)}: ${(chosen.share * 100).toFixed(1)}% of the run`
            : 'Share of the run at each shaft speed'}
        </span>
      </h3>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`${NAMES[side]} damper velocity histogram`}
        onPointerLeave={() => setActive(null)}
      >
        <rect
          x={x(-LOW_SPEED_MMS)}
          width={x(LOW_SPEED_MMS) - x(-LOW_SPEED_MMS)}
          y={8}
          height={base - 8}
          fill={COLORS.ink}
          opacity={0.06}
        />
        {bins.map((b, i) => {
          const h = Math.max(b.share > 0 ? 1.5 : 0, (b.share / top) * (base - 24))
          return (
            <g key={b.mms} onPointerEnter={() => setActive(i)}>
              <rect x={x(b.mms) - slot / 2} width={slot} y={0} height={base} fill="transparent" />
              <path
                d={`M${x(b.mms) - slot / 2 + 1} ${base}v${-Math.max(0, h - 3)}q0 ${-Math.min(3, h)} 3 ${-Math.min(3, h)}h${Math.max(0, slot - 8)}q3 0 3 ${Math.min(3, h)}v${Math.max(0, h - 3)}z`}
                fill={SIDE_COLOR[side]}
                opacity={active === null || active === i ? 1 : 0.55}
              />
            </g>
          )
        })}
        <line x1={0} x2={width} y1={base} y2={base} stroke={COLORS.ink2} />
        {[-400, -200, 0, 200, 400].map((t) => (
          <text key={t} x={x(t)} y={base + 16} textAnchor="middle" className="tick-text">
            {plain(t, 0)}
          </text>
        ))}
        <text x={4} y={height - 4} className="axis">
          Rebound
        </text>
        <text x={width - 4} y={height - 4} textAnchor="end" className="axis">
          Bump (mm/s)
        </text>
      </svg>
    </div>
  )
}

export function DamperPanel({ summary }: { summary: RunSummary }) {
  const rows = [
    ['highRebound', 'High-speed rebound'],
    ['lowRebound', 'Low-speed rebound'],
    ['lowBump', 'Low-speed bump'],
    ['highBump', 'High-speed bump'],
  ] as const
  return (
    <div className="instrument">
      <div className="instrument-head">
        <p>
          Where the dampers spend this run. The shaded band is low speed, under {LOW_SPEED_MMS} mm/s,
          where the body is controlled; outside it they are reacting to the road.
        </p>
      </div>
      <div className="pair-plots">
        {SIDES.map((side) => (
          <Histogram key={side} side={side} summary={summary} />
        ))}
      </div>
      <div className="scroll">
        <table className="plain">
          <thead>
            <tr>
              <th scope="col">Damper use</th>
              {SIDES.map((side) => (
                <th scope="col" key={side}>
                  <i className={`key ${side}`} /> {NAMES[side]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([id, label]) => (
              <tr key={id}>
                <th scope="row">{label}</th>
                {SIDES.map((side) => (
                  <td key={side}>{(summary[side].damper.zones[id] * 100).toFixed(0)}%</td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">Peak shaft speed, bump / rebound</th>
              {SIDES.map((side) => (
                <td key={side}>
                  {summary[side].damper.peakBumpMms.toFixed(0)} /{' '}
                  {summary[side].damper.peakReboundMms.toFixed(0)} mm/s
                </td>
              ))}
            </tr>
            <tr>
              <th scope="row">Damper rate at the shaft</th>
              {SIDES.map((side) => (
                <td key={side}>{Math.round(summary[side].damper.rate).toLocaleString('en-AU')} N·s/m</td>
              ))}
            </tr>
            <tr>
              <th scope="row">Peak damper force</th>
              {SIDES.map((side) => {
                const d = summary[side].damper
                return (
                  <td key={side}>
                    {((d.rate * Math.max(d.peakBumpMms, d.peakReboundMms)) / 1e6).toFixed(2)} kN
                  </td>
                )
              })}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="note">The model uses one linear rate per damper, the same in bump and rebound.</p>
    </div>
  )
}

export function TravelPanel({
  setup,
  summary,
  playback,
  reference,
}: {
  setup: Setup
  summary: RunSummary
  playback: Playback
  reference: Named<Setup>
}) {
  const curves = useMemo(() => {
    const of = (s: Setup) => {
      const modal = staticModal(s)
      return (side: Side, mm: number) => {
        const stop = bump(s[side], s.full, modal[side], mm / 1000, 0)
        const load =
          staticLoadN(modal[side], s[side].unsprung) + (modal[side].kw * mm) / 1000 + stop.force
        return { load: load / 1000, zeta: stop.zeta, free: stop.freeMm }
      }
    }
    return { live: of(setup), ref: reference ? of(reference.value) : null }
  }, [setup, reference])

  const free = { front: curves.live('front', 0).free, rear: curves.live('rear', 0).free }
  const x0 = -10 * Math.ceil(Math.max(20, summary.front.maxDroopMm, summary.rear.maxDroopMm) / 10)
  const x1 =
    10 *
    Math.ceil(
      Math.max(
        40,
        free.front + 20,
        free.rear + 20,
        summary.front.maxBumpMm + 6,
        summary.rear.maxBumpMm + 6,
      ) / 10,
    )

  const series = useMemo(() => {
    const steps = Array.from({ length: 121 }, (_, i) => x0 + ((x1 - x0) * i) / 120)
    const lines = (key: 'load' | 'zeta'): Series[] =>
      [curves.ref, curves.live].flatMap((curve, i) =>
        curve
          ? SIDES.map((side) => ({
              id: `${side}${i}`,
              name: i === 0 ? `${NAMES[side]}, reference` : NAMES[side],
              color: SIDE_COLOR[side],
              ghost: i === 0,
              points: steps.map((mm) => [mm, curve(side, mm)[key]] as const),
            }))
          : [],
      )
    return { load: lines('load'), zeta: lines('zeta') }
  }, [curves, x0, x1])

  const dots = useRef<Partial<Record<Side, SVGCircleElement | null>>>({})
  const map = useRef<{ sx: (v: number) => number; sy: (v: number) => number } | null>(null)
  useEffect(
    () =>
      playback.subscribe((frame) => {
        for (const side of SIDES) {
          const dot = dots.current[side]
          if (!dot || !map.current) continue
          const mm = frame[side].wheel * 1000
          dot.setAttribute('cx', map.current.sx(mm).toFixed(1))
          dot.setAttribute('cy', map.current.sy(curves.live(side, mm).load).toFixed(1))
        }
      }),
    [playback, curves],
  )

  const topLoad = Math.max(
    ...SIDES.map((side) => curves.live(side, Math.min(x1, free[side] + 28)).load),
    6,
  )
  const x = { min: x0, max: x1, label: 'Wheel travel from static', unit: 'mm', digits: 0 }
  const marks: Mark[] = SIDES.map((side) => ({
    x: free[side],
    label: `${NAMES[side]} stop touches at ${free[side].toFixed(0)} mm`,
    side: 'left',
  }))
  return (
    <div className="instrument">
      <div className="instrument-head">
        <p>
          Corner load through the wheel’s travel. The dots follow the car; the bars show how much travel
          this run used.
        </p>
        <Legend reference={reference?.name ?? null} />
      </div>
      <LinePlot
        title="Corner load against wheel travel"
        x={x}
        y={{ min: 0, max: niceRange(0, topLoad, 5)[1], label: 'Corner load', unit: 'kN', digits: 1 }}
        series={series.load}
        marks={marks}
        height={310}
        overlay={(sx, sy) => {
          map.current = { sx, sy }
          return (
            <g>
              {SIDES.map((side, i) => (
                <rect
                  key={side}
                  x={sx(-summary[side].maxDroopMm)}
                  width={Math.max(2, sx(summary[side].maxBumpMm) - sx(-summary[side].maxDroopMm))}
                  y={sy(0) - 9 - i * 9}
                  height={6}
                  rx={3}
                  fill={SIDE_COLOR[side]}
                />
              ))}
              {SIDES.map((side) => (
                <circle
                  key={side}
                  ref={(el) => {
                    dots.current[side] = el
                  }}
                  r={6.5}
                  cx={-20}
                  cy={-20}
                  fill={SIDE_COLOR[side]}
                  stroke="var(--face)"
                  strokeWidth={2.5}
                />
              ))}
            </g>
          )
        }}
      />
      <LinePlot
        title="Effective damping ratio against wheel travel"
        x={x}
        y={{
          min: 0,
          max: niceRange(0, Math.max(setup.front.zeta, setup.rear.zeta) * 1.1, 4)[1],
          label: 'Effective ζ',
          unit: '',
          digits: 2,
        }}
        series={series.zeta}
        height={200}
      />
    </div>
  )
}
