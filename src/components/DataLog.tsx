import { useEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { Download } from 'lucide-react'
import { download } from '../lib/download'
import type { Playback } from '../lib/playback'
import { sampleAt } from '../lib/playback'
import { niceRange, plain, ticks } from '../lib/scale'
import { COLORS, SIDE_COLOR } from '../lib/theme'
import { useWidth } from '../lib/useWidth'
import { SIDES, staticLoadN, type Side } from '../physics/analysis'
import type { Frame } from '../physics/solver2dof'
import { staticModal } from '../physics/staticModal'
import type { Setup } from '../state/setup'
import { Legend } from './LinePlot'

type Channel = {
  id: string
  name: string
  unit: string
  digits: number
  read: (frame: Frame, side: Side, load: Record<Side, number>) => number
  single?: boolean
  floor?: number
}

type Props = {
  frames: Frame[]
  setup: Setup
  reference: { name: string; frames: Frame[]; setup: Setup } | null
  playback: Playback
  /** Label for a time on the horizontal axis: road distance, or sweep frequency. */
  xLabel: string
  xTicks: { t: number; label: string }[]
  xAt: (t: number) => string
  zetaFloor: number
  fileName: string
}

const ROW = 92
const TOP = 6
const AXIS = 34
const LEFT = 132

function loads(setup: Setup): Record<Side, number> {
  const modal = staticModal(setup)
  return {
    front: staticLoadN(modal.front, setup.front.unsprung),
    rear: staticLoadN(modal.rear, setup.rear.unsprung),
  }
}

/** Keeps the highest and lowest sample in each bucket so short spikes survive the reduction. */
function reduce(frames: Frame[], read: (f: Frame) => number, buckets: number): [number, number][] {
  const size = Math.max(1, frames.length / buckets)
  const out: [number, number][] = []
  for (let start = 0; start < frames.length; start += size) {
    let low: [number, number] | null = null
    let high: [number, number] | null = null
    const end = Math.min(frames.length, start + size)
    for (let i = Math.floor(start); i < end; i += 1) {
      const f = frames[i]!
      const v = read(f)
      if (!low || v < low[1]) low = [f.t, v]
      if (!high || v > high[1]) high = [f.t, v]
    }
    if (low && high) out.push(...(low[0] <= high[0] ? [low, high] : [high, low]))
  }
  return out
}

export default function DataLog(props: Props) {
  const { frames, setup, reference, playback, xLabel, xTicks, xAt, zetaFloor, fileName } = props
  const [box, width] = useWidth<HTMLDivElement>()
  const head = useRef<HTMLDivElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const cells = useRef(new Map<string, HTMLElement>())

  const channels = useMemo<Channel[]>(
    () => [
      { id: 'ground', name: 'Ground input', unit: 'mm', digits: 0, read: (f, s) => f[s].ground * 1000 },
      { id: 'travel', name: 'Wheel travel', unit: 'mm', digits: 0, read: (f, s) => f[s].wheel * 1000 },
      {
        id: 'load',
        name: 'Tyre load',
        unit: '%',
        digits: 0,
        read: (f, s, l) => 100 * (1 + f[s].force / l[s]),
      },
      {
        id: 'zeta',
        name: 'Effective ζ',
        unit: '',
        digits: 2,
        read: (f, s) => f[s].stop.zeta,
        floor: zetaFloor,
      },
      {
        id: 'pitch',
        name: 'Body pitch',
        unit: '°',
        digits: 2,
        read: (f) => (f.pitch * 180) / Math.PI,
        single: true,
      },
    ],
    [zetaFloor],
  )
  const load = useMemo(() => loads(setup), [setup])
  const duration = frames[frames.length - 1]!.t
  const plotW = width - LEFT - 12
  const height = TOP + channels.length * ROW + AXIS

  const drawn = useMemo(() => {
    const buckets = Math.min(700, Math.max(160, plotW))
    const refLoad = reference ? loads(reference.setup) : null
    return channels.map((channel, row) => {
      const sides: Side[] = channel.single ? ['front'] : SIDES
      const live = sides.map((side) => reduce(frames, (f) => channel.read(f, side, load), buckets))
      const ghost =
        reference && refLoad && channel.id !== 'ground'
          ? sides.map((side) => reduce(reference.frames, (f) => channel.read(f, side, refLoad), buckets))
          : []
      const values = [...live, ...ghost].flat().map((p) => p[1])
      if (channel.floor !== undefined) values.push(channel.floor)
      const [min, max] = niceRange(Math.min(...values), Math.max(...values), 3)
      const y0 = TOP + row * ROW + 10
      const y1 = TOP + (row + 1) * ROW - 8
      const y = (v: number) => y1 - ((v - min) / (max - min)) * (y1 - y0)
      const path = (points: [number, number][]) =>
        points
          .map(
            (p, i) =>
              `${i ? 'L' : 'M'}${(LEFT + (p[0] / duration) * plotW).toFixed(1)} ${y(p[1]).toFixed(1)}`,
          )
          .join('')
      return {
        channel,
        sides,
        y,
        ticks: ticks(min, max, 3),
        live: live.map(path),
        ghost: ghost.map(path),
      }
    })
  }, [channels, duration, frames, load, plotW, reference])

  useEffect(() => {
    let last = 0
    return playback.subscribe((frame, time) => {
      if (head.current)
        head.current.style.transform = `translateX(${LEFT + (time / duration) * plotW}px)`
      const now = performance.now()
      if (playback.playing && now - last < 80) return
      last = now
      if (readout.current) readout.current.textContent = xAt(time)
      for (const channel of channels) {
        for (const side of SIDES) {
          const cell = cells.current.get(channel.id + side)
          if (cell) cell.textContent = plain(channel.read(frame, side, load), channel.digits)
        }
      }
    })
  }, [playback, channels, duration, plotW, load, xAt])

  // Drop tick labels that would run into the one before on narrow screens.
  const roomy = xTicks.reduce<typeof xTicks>((kept, tick) => {
    const last = kept[kept.length - 1]
    return !last || ((tick.t - last.t) / duration) * plotW > 34 ? [...kept, tick] : kept
  }, [])

  const seek = (event: PointerEvent<HTMLDivElement>) => {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - LEFT
    playback.seek((Math.min(plotW, Math.max(0, x)) / plotW) * duration)
  }
  const key = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    playback.seek(playback.time + step * (event.shiftKey ? 0.25 : 0.02))
  }

  const save = () => {
    const head = [
      'time_s',
      ...channels.flatMap((c) => (c.single ? [c.id] : SIDES.map((s) => `${c.id}_${s}`))),
    ]
    const lines = Array.from({ length: Math.floor(duration / 0.01) + 1 }, (_, i) => {
      const f = sampleAt(frames, i * 0.01)
      const row = channels.flatMap((c) =>
        c.single ? [c.read(f, 'front', load)] : SIDES.map((s) => c.read(f, s, load)),
      )
      return [(i * 0.01).toFixed(2), ...row.map((v) => v.toFixed(4))].join(',')
    })
    download(`${fileName}.csv`, 'text/csv', [head.join(','), ...lines].join('\n'))
  }

  return (
    <div className="instrument">
      <div className="instrument-head">
        <p>Drag across the traces to scrub the car. Every channel shares the playhead.</p>
        <Legend reference={reference?.name ?? null} />
      </div>
      <div
        className="log"
        ref={box}
        role="slider"
        tabIndex={0}
        aria-label="Position in the run"
        aria-valuemin={0}
        aria-valuemax={Number(duration.toFixed(2))}
        aria-valuenow={0}
        aria-valuetext="Use the arrow keys to step through the run"
        onKeyDown={key}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          seek(e)
        }}
        onPointerMove={(e) => e.buttons === 1 && seek(e)}
      >
        <svg width={width} height={height} aria-hidden="true">
          {drawn.map(({ channel, sides, y, ticks: rows, live, ghost }, row) => (
            <g key={channel.id}>
              {row > 0 && (
                <line className="rule" x1={0} x2={width} y1={TOP + row * ROW} y2={TOP + row * ROW} />
              )}
              {rows.map((t) => (
                <g key={t} className="tick">
                  <line
                    x1={LEFT}
                    x2={LEFT + plotW}
                    y1={y(t)}
                    y2={y(t)}
                    className={t === 0 ? 'zero' : undefined}
                  />
                  <text x={LEFT - 7} y={y(t)} textAnchor="end" dominantBaseline="middle">
                    {plain(t, 2)}
                  </text>
                </g>
              ))}
              {channel.floor !== undefined && (
                <g className="mark">
                  <line x1={LEFT} x2={LEFT + plotW} y1={y(channel.floor)} y2={y(channel.floor)} />
                  <text x={LEFT + plotW - 4} y={y(channel.floor) - 5} textAnchor="end">
                    Safe floor {channel.floor.toFixed(2)}
                  </text>
                </g>
              )}
              <g fill="none" strokeLinejoin="round">
                {ghost.map((d, i) => (
                  <path
                    key={`g${i}`}
                    d={d}
                    stroke={channel.single ? COLORS.ink2 : SIDE_COLOR[sides[i]!]}
                    strokeWidth={1.5}
                    opacity={0.35}
                  />
                ))}
                {live.map((d, i) => (
                  <path
                    key={i}
                    d={d}
                    stroke={channel.single ? COLORS.ink : SIDE_COLOR[sides[i]!]}
                    strokeWidth={1.8}
                  />
                ))}
              </g>
            </g>
          ))}
          {roomy.map(({ t, label }) => (
            <g key={label} className="tick">
              <line
                x1={LEFT + (t / duration) * plotW}
                x2={LEFT + (t / duration) * plotW}
                y1={height - AXIS}
                y2={height - AXIS + 5}
                className="zero"
              />
              <text x={LEFT + (t / duration) * plotW} y={height - AXIS + 17} textAnchor="middle">
                {label}
              </text>
            </g>
          ))}
          <text className="axis" x={0} y={height - AXIS + 17}>
            {xLabel}
          </text>
        </svg>
        <div className="log-names">
          {channels.map((channel, row) => (
            <div key={channel.id} style={{ top: TOP + row * ROW + 9 }}>
              <span>
                {channel.name}
                {channel.unit && <small> {channel.unit}</small>}
              </span>
              {(channel.single ? (['front'] as Side[]) : SIDES).map((side) => (
                <b key={side}>
                  {!channel.single && <i className={`key ${side}`} />}
                  <span
                    ref={(el) => {
                      if (el) cells.current.set(channel.id + side, el)
                      else cells.current.delete(channel.id + side)
                    }}
                  >
                    –
                  </span>
                </b>
              ))}
            </div>
          ))}
        </div>
        <div className="playhead" ref={head} style={{ height: height - AXIS }}>
          <span ref={readout} />
        </div>
      </div>
      <button className="quiet" onClick={save}>
        <Download /> Export this run as CSV
      </button>
    </div>
  )
}
