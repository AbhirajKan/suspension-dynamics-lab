import { useId, useMemo, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { plain, ticks } from '../lib/scale'
import { useWidth } from '../lib/useWidth'

export type XY = readonly [number, number]
export type Series = {
  id: string
  name: string
  color: string
  points: XY[]
  /** Reference setups are drawn thin and pale behind the live one. */
  ghost?: boolean
}
type Axis = {
  min: number
  max: number
  label: string
  unit: string
  digits?: number
  log?: boolean
  ticks?: number[]
}
export type Mark = { x?: number; y?: number; label: string; side?: 'left' | 'right' }
export type Area = { x0: number; x1: number; y0?: number; y1?: number; color: string; opacity?: number }
export type Dot = { x: number; y: number; color: string; label?: string }

type Props = {
  title: string
  x: Axis
  y: Axis
  series: Series[]
  marks?: Mark[]
  areas?: Area[]
  dots?: Dot[]
  height?: number
  /** Extra SVG drawn in plot coordinates, for example live markers. */
  overlay?: (sx: (x: number) => number, sy: (y: number) => number) => ReactNode
}

const PAD = { left: 50, right: 14, top: 30, bottom: 40 }

export function valueAt(points: XY[], x: number): number | null {
  if (!points.length || x < points[0]![0] || x > points[points.length - 1]![0]) return null
  let low = 0
  let high = points.length - 1
  while (high - low > 1) {
    const mid = (low + high) >> 1
    if (points[mid]![0] <= x) low = mid
    else high = mid
  }
  const a = points[low]!
  const b = points[high]!
  return b[0] === a[0] ? a[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])
}

export default function LinePlot({
  title,
  x,
  y,
  series,
  marks = [],
  areas = [],
  dots = [],
  height = 300,
  overlay,
}: Props) {
  const [box, width] = useWidth<HTMLDivElement>()
  const [cursor, setCursor] = useState<number | null>(null)
  const clip = useId().replace(/[^a-zA-Z0-9]/g, '')
  const right = width - PAD.right
  const bottom = height - PAD.bottom
  const norm = (v: number) =>
    x.log ? Math.log(v / x.min) / Math.log(x.max / x.min) : (v - x.min) / (x.max - x.min)
  const sx = (v: number) => PAD.left + norm(v) * (right - PAD.left)
  const sy = (v: number) => bottom - ((v - y.min) / (y.max - y.min)) * (bottom - PAD.top)
  const fromPixel = (px: number) => {
    const k = Math.min(1, Math.max(0, (px - PAD.left) / (right - PAD.left)))
    return x.log ? x.min * (x.max / x.min) ** k : x.min + k * (x.max - x.min)
  }
  const xTicks = x.ticks ?? ticks(x.min, x.max, Math.max(3, Math.round(width / 95)))
  const yTicks = y.ticks ?? ticks(y.min, y.max, 5)
  const paths = useMemo(
    () =>
      series.map((s) =>
        s.points.map((p, i) => `${i ? 'L' : 'M'}${sx(p[0]).toFixed(1)} ${sy(p[1]).toFixed(1)}`).join(''),
      ),
    // sx and sy depend only on these values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, width, height, x.min, x.max, x.log, y.min, y.max],
  )

  const move = (event: PointerEvent<SVGSVGElement>) => {
    setCursor(fromPixel(event.clientX - event.currentTarget.getBoundingClientRect().left))
  }
  const key = (event: KeyboardEvent<SVGSVGElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (event.key === 'Escape') setCursor(null)
    if (!step) return
    event.preventDefault()
    const from = cursor === null ? PAD.left : sx(cursor)
    setCursor(fromPixel(from + (step * (right - PAD.left)) / (event.shiftKey ? 10 : 50)))
  }

  const rows = cursor === null ? [] : series.map((s) => ({ s, v: valueAt(s.points, cursor) }))
  const left = cursor !== null && sx(cursor) > width * 0.6
  const samples = Array.from({ length: 11 }, (_, i) =>
    x.log ? x.min * (x.max / x.min) ** (i / 10) : x.min + ((x.max - x.min) * i) / 10,
  )

  return (
    <figure className="plot">
      <div className="plot-box" ref={box}>
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${title}. Use the left and right arrow keys to read values.`}
          tabIndex={0}
          onPointerMove={move}
          onPointerDown={move}
          onPointerLeave={() => setCursor(null)}
          onBlur={() => setCursor(null)}
          onKeyDown={key}
        >
          <clipPath id={clip}>
            <rect x={PAD.left} y={PAD.top - 6} width={right - PAD.left} height={bottom - PAD.top + 6} />
          </clipPath>
          {areas.map((a, i) => (
            <rect
              key={i}
              x={sx(a.x0)}
              width={Math.max(0, sx(a.x1) - sx(a.x0))}
              y={sy(a.y1 ?? y.max)}
              height={Math.max(0, sy(a.y0 ?? y.min) - sy(a.y1 ?? y.max))}
              fill={a.color}
              opacity={a.opacity ?? 0.1}
            />
          ))}
          {yTicks.map((t) => (
            <g key={t} className="tick">
              <line
                x1={PAD.left}
                x2={right}
                y1={sy(t)}
                y2={sy(t)}
                className={t === 0 ? 'zero' : undefined}
              />
              <text x={PAD.left - 8} y={sy(t)} textAnchor="end" dominantBaseline="middle">
                {plain(t, y.digits ?? 2)}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <g key={t} className="tick">
              <line x1={sx(t)} x2={sx(t)} y1={bottom} y2={bottom + 5} className="zero" />
              <text x={sx(t)} y={bottom + 17} textAnchor="middle">
                {plain(t, x.digits ?? 2)}
              </text>
            </g>
          ))}
          <text className="axis" x={right} y={height - 5} textAnchor="end">
            {x.label} ({x.unit})
          </text>
          <text className="axis" x={0} y={12}>
            {y.label}
            {y.unit && ` (${y.unit})`}
          </text>
          <g clipPath={`url(#${clip})`} fill="none" strokeLinejoin="round" strokeLinecap="round">
            {series.map((s, i) => (
              <path
                key={s.id}
                d={paths[i]}
                stroke={s.color}
                strokeWidth={s.ghost ? 1.5 : 2}
                opacity={s.ghost ? 0.38 : 1}
              />
            ))}
          </g>
          {marks.map((m, i) => {
            const vertical = m.x !== undefined
            const at = vertical ? sx(m.x!) : sy(m.y!)
            const flip = m.side === 'left' || (vertical && at > width - 150)
            return (
              <g key={i} className="mark">
                <line
                  {...(vertical
                    ? { x1: at, x2: at, y1: PAD.top, y2: bottom }
                    : { x1: PAD.left, x2: right, y1: at, y2: at })}
                />
                <text
                  x={vertical ? at + (flip ? -6 : 6) : right - 4}
                  y={vertical ? PAD.top + 8 + i * 17 : at - 6}
                  textAnchor={vertical && !flip ? 'start' : 'end'}
                >
                  {m.label}
                </text>
              </g>
            )
          })}
          {dots.map((d, i) => (
            <circle
              key={i}
              cx={sx(d.x)}
              cy={sy(d.y)}
              r={5}
              fill={d.color}
              stroke="var(--face)"
              strokeWidth={2}
            />
          ))}
          {overlay?.(sx, sy)}
          {cursor !== null && (
            <g pointerEvents="none">
              <line className="cursor" x1={sx(cursor)} x2={sx(cursor)} y1={PAD.top} y2={bottom} />
              {rows.map(
                ({ s, v }) =>
                  v !== null &&
                  !s.ghost && (
                    <circle
                      key={s.id}
                      cx={sx(cursor)}
                      cy={sy(v)}
                      r={4.5}
                      fill={s.color}
                      stroke="var(--face)"
                      strokeWidth={2}
                    />
                  ),
              )}
            </g>
          )}
        </svg>
        {cursor !== null && (
          <div
            className="tip"
            style={left ? { right: width - sx(cursor) + 12 } : { left: sx(cursor) + 12 }}
          >
            <strong>
              {plain(cursor, x.digits ?? 2)} {x.unit}
            </strong>
            {rows.map(({ s, v }) => (
              <span key={s.id}>
                <i style={{ background: s.color, opacity: s.ghost ? 0.4 : 1 }} />
                <b>{v === null ? '–' : plain(v, y.digits ?? 2)}</b> {s.name}
              </span>
            ))}
          </div>
        )}
      </div>
      <details className="values">
        <summary>Values</summary>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">
                  {x.label} ({x.unit})
                </th>
                {series.map((s) => (
                  <th key={s.id} scope="col">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {samples.map((at) => (
                <tr key={at}>
                  <th scope="row">{plain(at, x.digits ?? 2)}</th>
                  {series.map((s) => {
                    const v = valueAt(s.points, at)
                    return <td key={s.id}>{v === null ? '–' : plain(v, y.digits ?? 2)}</td>
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}

export function Legend({ reference }: { reference: string | null }) {
  return (
    <div className="legend">
      <span>
        <i className="key front" /> Front
      </span>
      <span>
        <i className="key rear" /> Rear
      </span>
      {reference && (
        <span>
          <i className="key pale front" />
          <i className="key pale rear" /> {reference}
        </span>
      )}
    </div>
  )
}
