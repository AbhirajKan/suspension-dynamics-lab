import { useId, useState } from 'react'
import type { PointerEvent } from 'react'
import type { Response } from '../physics/impulse'

type ImpulsePoint = Response['points'][number]
type ChartEvent = PointerEvent<SVGSVGElement>

const WIDTH = 800
const HEIGHT = 340
const X_MAX = 2
const PLOT = { left: 52, right: 782, top: 18, bottom: 292 }
const PLOT_WIDTH = PLOT.right - PLOT.left
const PLOT_HEIGHT = PLOT.bottom - PLOT.top
const FRONT_COLOR = '#32e6ce'
const REAR_COLOR = '#ff9955'
const TOOLTIP_WIDTH = 176

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function formatTick(value: number, digits: number): string {
  if (Math.abs(value) < 0.0000001) return '0'
  const formatted = value.toFixed(digits)
  return formatted.includes('.') ? formatted.replace(/\.?0+$/, '') : formatted
}

function formatTime(value: number): string {
  return value.toFixed(3)
}

function formatMm(value: number): string {
  return value.toFixed(2)
}

function linePath(
  points: ImpulsePoint[],
  x: (time: number) => number,
  y: (value: number) => number,
  value: (point: ImpulsePoint) => number,
): string {
  return points
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'} ${x(point.t).toFixed(2)} ${y(value(point)).toFixed(2)}`,
    )
    .join(' ')
}

export default function ImpulseChart({ response }: { response: Response }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const reactId = useId()
  const clipId = `impulse-clip-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const points = response.points
  const x = (time: number) => PLOT.left + (time / X_MAX) * PLOT_WIDTH

  const peakMagnitude = Math.max(
    Math.abs(response.envelope),
    Math.abs(response.frontPeak.front),
    Math.abs(response.rearPeak.rear),
  )
  const maxAmplitude = points.reduce(
    (maximum, point) => Math.max(maximum, Math.abs(point.front), Math.abs(point.rear)),
    peakMagnitude,
  )
  const yLimit = maxAmplitude > 0 ? maxAmplitude * 1.45 : 1
  const y = (value: number) => PLOT.top + ((yLimit - value) / (2 * yLimit)) * PLOT_HEIGHT
  const yDigits = yLimit < 1 ? 3 : yLimit < 10 ? 2 : yLimit < 100 ? 1 : 0
  const xTicks = Array.from({ length: 9 }, (_, index) => (X_MAX * index) / 8)
  const yTicks = Array.from({ length: 7 }, (_, index) => -yLimit + (2 * yLimit * index) / 6)
  const band = Math.abs(response.envelope)
  const frontPath = linePath(points, x, y, (point) => point.front)
  const rearPath = linePath(points, x, y, (point) => point.rear)
  const envelopePath = [
    `M ${x(0)} ${y(band)}`,
    `L ${x(X_MAX)} ${y(band)}`,
    `L ${x(X_MAX)} ${y(-band)}`,
    `L ${x(0)} ${y(-band)} Z`,
  ].join(' ')

  const hoveredPoint = hoveredIndex === null ? null : (points[hoveredIndex] ?? null)
  const hoverX = hoveredPoint ? clamp(x(hoveredPoint.t), PLOT.left, PLOT.right) : PLOT.left
  const hoverFrontY = hoveredPoint ? clamp(y(hoveredPoint.front), PLOT.top, PLOT.bottom) : PLOT.top
  const tooltipX = clamp(hoverX + 12, PLOT.left + 4, PLOT.right - TOOLTIP_WIDTH - 4)
  const tooltipY = PLOT.top + 8

  const updateHover = (event: ChartEvent) => {
    if (points.length === 0) return
    const rect = event.currentTarget.getBoundingClientRect()
    const renderedWidth = rect.width > 0 ? rect.width : WIDTH
    const svgX = ((event.clientX - rect.left) / renderedWidth) * WIDTH
    const plotX = clamp(svgX, PLOT.left, PLOT.right)
    const time = ((plotX - PLOT.left) / PLOT_WIDTH) * X_MAX
    setHoveredIndex(Math.round((time / X_MAX) * (points.length - 1)))
  }

  const clearHover = () => setHoveredIndex(null)
  const delayX = x(clamp(response.delay, 0, X_MAX))
  const convergenceX = response.convergence === null ? null : x(clamp(response.convergence, 0, X_MAX))
  // Interpolate at the crossing, which can be between two chart samples.
  const sample = ((response.convergence ?? 0) * (points.length - 1)) / X_MAX
  const start = Math.floor(sample)
  const a = points[start].front
  const b = points[Math.min(points.length - 1, start + 1)].front
  const convergenceY = y(a + (b - a) * (sample - start))
  const frontPeakX = clamp(x(response.frontPeak.t), PLOT.left, PLOT.right)
  const frontPeakY = clamp(y(response.frontPeak.front), PLOT.top, PLOT.bottom)
  const rearPeakX = clamp(x(response.rearPeak.t), PLOT.left, PLOT.right)
  const rearPeakY = clamp(y(response.rearPeak.rear), PLOT.top, PLOT.bottom)

  return (
    <section
      aria-label="Impulse response chart"
      className="w-full min-w-0 rounded-md border border-slate-700/70 bg-[#101720] p-3 text-white"
    >
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold tracking-wide text-white">Impulse phase convergence</h3>
          <p className="mt-0.5 text-[10px] text-slate-400">Front vs rear heave · 2.0 s time history</p>
        </div>
        <div aria-label="Chart legend" className="flex items-center gap-3 text-[10px] text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-0.5 w-4 bg-[#32e6ce]" />
            Front
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="h-0.5 w-4 bg-[#ff9955]" />
            Rear
          </span>
        </div>
      </div>

      <svg
        aria-label="Front and rear suspension response in millimetres over time in seconds"
        className="block h-auto w-full touch-none select-none"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        onPointerMove={updateHover}
        onPointerLeave={clearHover}
      >
        <title>Impulse phase convergence</title>
        <desc>
          Front heave in teal and rear heave in orange, with delay, peaks, convergence, and the settling
          envelope.
        </desc>
        <defs>
          <clipPath id={clipId}>
            <rect x={PLOT.left} y={PLOT.top} width={PLOT_WIDTH} height={PLOT_HEIGHT} />
          </clipPath>
        </defs>

        <rect
          x={PLOT.left}
          y={PLOT.top}
          width={PLOT_WIDTH}
          height={PLOT_HEIGHT}
          fill="#0b1220"
          fillOpacity={0.55}
        />
        <g aria-hidden="true">
          {xTicks.map((tick) => (
            <g key={`x-${tick}`}>
              <line
                x1={x(tick)}
                x2={x(tick)}
                y1={PLOT.top}
                y2={PLOT.bottom}
                stroke="#cbd5e1"
                strokeOpacity={0.13}
                strokeWidth={0.6}
              />
              <line
                x1={x(tick)}
                x2={x(tick)}
                y1={PLOT.bottom}
                y2={PLOT.bottom + 5}
                stroke="#94a3b8"
                strokeWidth={0.8}
              />
              <text x={x(tick)} y={PLOT.bottom + 19} fill="#94a3b8" fontSize={12} textAnchor="middle">
                {formatTick(tick, 2)}
              </text>
            </g>
          ))}
          {yTicks.map((tick) => (
            <g key={`y-${tick}`}>
              <line
                x1={PLOT.left}
                x2={PLOT.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="#cbd5e1"
                strokeOpacity={0.13}
                strokeWidth={0.6}
              />
              <line
                x1={PLOT.left - 5}
                x2={PLOT.left}
                y1={y(tick)}
                y2={y(tick)}
                stroke="#94a3b8"
                strokeWidth={0.8}
              />
              <text
                x={PLOT.left - 9}
                y={y(tick)}
                fill="#94a3b8"
                dominantBaseline="middle"
                fontSize={12}
                textAnchor="end"
              >
                {formatTick(tick, yDigits)}
              </text>
            </g>
          ))}
          <line
            x1={PLOT.left}
            x2={PLOT.right}
            y1={y(0)}
            y2={y(0)}
            stroke="#94a3b8"
            strokeOpacity={0.55}
            strokeWidth={0.9}
          />
          <line
            x1={PLOT.left}
            x2={PLOT.right}
            y1={PLOT.bottom}
            y2={PLOT.bottom}
            stroke="#64748b"
            strokeWidth={1}
          />
          <line
            x1={PLOT.left}
            x2={PLOT.left}
            y1={PLOT.top}
            y2={PLOT.bottom}
            stroke="#64748b"
            strokeWidth={1}
          />
          <text
            x={(PLOT.left + PLOT.right) / 2}
            y={HEIGHT - 7}
            fill="#cbd5e1"
            fontSize={11}
            textAnchor="middle"
          >
            Time (s)
          </text>
          <text
            x={14}
            y={(PLOT.top + PLOT.bottom) / 2}
            fill="#cbd5e1"
            fontSize={11}
            textAnchor="middle"
            transform={`rotate(-90 14 ${(PLOT.top + PLOT.bottom) / 2})`}
          >
            Heave (mm)
          </text>
        </g>

        <path
          clipPath={`url(#${clipId})`}
          data-testid="settling-envelope"
          d={envelopePath}
          fill={FRONT_COLOR}
          fillOpacity={0.09}
          stroke={FRONT_COLOR}
          strokeDasharray="3 4"
          strokeOpacity={0.35}
          strokeWidth={0.8}
        />
        <g clipPath={`url(#${clipId})`}>
          <path
            d={frontPath}
            fill="none"
            stroke={FRONT_COLOR}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={rearPath}
            fill="none"
            stroke={REAR_COLOR}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            vectorEffect="non-scaling-stroke"
          />
        </g>

        <g data-testid="delay-cue" pointerEvents="none">
          <line
            x1={delayX}
            x2={delayX}
            y1={PLOT.top}
            y2={PLOT.bottom}
            stroke="#cbd5e1"
            strokeDasharray="4 4"
            strokeOpacity={0.65}
            strokeWidth={0.9}
          />
          <text
            x={clamp(delayX + 6, PLOT.left + 4, PLOT.right - 112)}
            y={PLOT.top + 14}
            fill="#cbd5e1"
            fontSize={12}
          >
            Delay {formatTime(response.delay)} s
          </text>
        </g>

        {convergenceX !== null && response.convergence !== null && (
          <g data-testid="convergence-marker" pointerEvents="none">
            <line
              x1={convergenceX}
              x2={convergenceX}
              y1={PLOT.top}
              y2={PLOT.bottom}
              stroke="#e2e8f0"
              strokeDasharray="2 4"
              strokeOpacity={0.8}
              strokeWidth={1}
            />
            <path
              d="M 0 -5 L 5 0 L 0 5 L -5 0 Z"
              transform={`translate(${convergenceX} ${convergenceY})`}
              fill="#e2e8f0"
            />
            <text
              x={clamp(convergenceX + 6, PLOT.left + 4, PLOT.right - 132)}
              y={PLOT.top + 32}
              fill="#e2e8f0"
              fontSize={12}
            >
              Convergence {formatTime(response.convergence)} s
            </text>
          </g>
        )}

        <g data-testid="front-peak" pointerEvents="none">
          <circle
            cx={frontPeakX}
            cy={frontPeakY}
            r={4}
            fill="#101720"
            stroke={FRONT_COLOR}
            strokeWidth={2}
          />
        </g>
        <g data-testid="rear-peak" pointerEvents="none">
          <circle
            cx={rearPeakX}
            cy={rearPeakY}
            r={4}
            fill="#101720"
            stroke={REAR_COLOR}
            strokeWidth={2}
          />
        </g>

        {hoveredPoint && (
          <g data-testid="hover-crosshair" pointerEvents="none">
            <line
              x1={hoverX}
              x2={hoverX}
              y1={PLOT.top}
              y2={PLOT.bottom}
              stroke="#f8fafc"
              strokeDasharray="3 3"
              strokeOpacity={0.8}
              strokeWidth={0.9}
            />
            <line
              x1={PLOT.left}
              x2={PLOT.right}
              y1={hoverFrontY}
              y2={hoverFrontY}
              stroke="#f8fafc"
              strokeDasharray="3 3"
              strokeOpacity={0.35}
              strokeWidth={0.8}
            />
            <circle
              cx={hoverX}
              cy={hoverFrontY}
              r={3.5}
              fill={FRONT_COLOR}
              stroke="#101720"
              strokeWidth={1}
            />
            <circle
              cx={hoverX}
              cy={clamp(y(hoveredPoint.rear), PLOT.top, PLOT.bottom)}
              r={3.5}
              fill={REAR_COLOR}
              stroke="#101720"
              strokeWidth={1}
            />
            <rect
              x={tooltipX}
              y={tooltipY}
              width={TOOLTIP_WIDTH}
              height={52}
              rx={4}
              fill="#0b1220"
              stroke="#475569"
              strokeWidth={0.8}
            />
            <text x={tooltipX + 8} y={tooltipY + 15} fill="#e2e8f0" fontSize={12} fontFamily="monospace">
              t = {formatTime(hoveredPoint.t)} s
            </text>
            <text
              x={tooltipX + 8}
              y={tooltipY + 31}
              fill={FRONT_COLOR}
              fontSize={12}
              fontFamily="monospace"
            >
              Front {formatMm(hoveredPoint.front)} mm
            </text>
            <text
              x={tooltipX + 8}
              y={tooltipY + 46}
              fill={REAR_COLOR}
              fontSize={12}
              fontFamily="monospace"
            >
              Rear {formatMm(hoveredPoint.rear)} mm
            </text>
          </g>
        )}
      </svg>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-400">
        <span>
          Settling{' '}
          <span className="font-mono text-slate-200">
            {response.settled === null ? 'Not settled' : `${formatTime(response.settled)} s`}
          </span>
        </span>
        <span>
          Convergence{' '}
          <span className="font-mono text-slate-200">
            {response.convergence === null ? 'Not detected' : `${formatTime(response.convergence)} s`}
          </span>
        </span>
        <span>±5% envelope (±{formatMm(band)} mm)</span>
        <span className="sm:hidden">Delay {formatTime(response.delay)} s</span>
        <span className="text-[#32e6ce]">
          Front peak {formatMm(response.frontPeak.front)} mm at {formatTime(response.frontPeak.t)} s
        </span>
        <span className="text-[#ff9955]">
          Rear peak {formatMm(response.rearPeak.rear)} mm at {formatTime(response.rearPeak.t)} s
        </span>
      </div>
    </section>
  )
}
