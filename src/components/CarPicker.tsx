import { bodyFor, platforms } from '../data'
import type { Body, Platform } from '../types'

const GLASS = new Set(['glassBand', 'glass', 'black'])

function MiniCar({ body, wheelbaseMm, paint }: { body: Body; wheelbaseMm: number; paint: string }) {
  const width = body.lengthMm + 80
  return (
    <svg
      viewBox={`${-body.rearOverhangMm - 40} ${-body.heightMm - 40} ${width} ${body.heightMm + 60}`}
      aria-hidden="true"
    >
      <path d={body.outline} fill={paint} stroke="rgb(255 255 255 / 0.55)" strokeWidth={18} />
      {body.layers
        .filter((layer) => GLASS.has(layer.role))
        .map((layer) => (
          <path key={layer.d} d={layer.d} fill="#10171a" />
        ))}
      {[0, wheelbaseMm].map((x) => (
        <g key={x}>
          <circle cx={x} cy={-330} r={330} fill="#0b0f0e" />
          <circle cx={x} cy={-330} r={205} fill="#8d9894" />
          <circle cx={x} cy={-330} r={70} fill="#0b0f0e" />
        </g>
      ))}
    </svg>
  )
}

type Props = {
  platform: Platform
  paints: Record<string, string>
  onPick: (platform: Platform) => void
}

export default function CarPicker({ platform, paints, onPick }: Props) {
  return (
    <div className="cars" role="group" aria-label="Car on the bench">
      {platforms.map((p) => {
        const body = bodyFor(p.id)
        return (
          <button key={p.id} aria-pressed={p.id === platform.id} onClick={() => onPick(p)}>
            <MiniCar
              body={body}
              wheelbaseMm={p.massAndDimensions.wheelbaseMm}
              paint={paints[p.id] ?? body.paints[0]!.hex}
            />
            <span>
              {p.displayName.split(' (')[0]} <small>{p.chassisCode}</small>
            </span>
          </button>
        )
      })}
    </div>
  )
}
