import { useEffect, useMemo, useRef } from 'react'
import { roadAt } from '../physics/roadProfile'
import type { Road } from '../types'
import type { Playback } from '../lib/playback'

/** The slider follows the front contact patch along the exact road input. Vertical scale is exaggerated. */
export default function RoadStrip({
  road,
  playback,
  onSeek,
}: {
  road: Road
  playback: Playback
  onSeek: () => void
}) {
  const slider = useRef<HTMLInputElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const { lengthM } = road
  const shape = useMemo(() => {
    const samples = Array.from(
      { length: 1001 },
      (_, i) => roadAt(road, (i * road.lengthM) / 1000).height,
    )
    const scale = 18 / Math.max(0.001, ...samples.map(Math.abs))
    return samples.map((y, i) => i + ',' + (22 - y * scale).toFixed(2)).join(' ')
  }, [road])
  useEffect(
    () =>
      playback.subscribe((_, time) => {
        const input = slider.current
        if (!input || !readout.current) return
        const metres = (time / playback.duration) * lengthM
        input.value = metres.toFixed(1)
        readout.current.textContent = Math.round(metres) + ' / ' + lengthM + ' m'
      }),
    [lengthM, playback],
  )

  return (
    <div className="road-strip">
      <div>
        <svg viewBox="0 0 1000 44" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 22h1000" stroke="currentColor" opacity=".3" />
          <polyline
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            vectorEffect="non-scaling-stroke"
            points={shape}
          />
        </svg>
        <input
          aria-label="Front wheel position along the road in metres"
          type="range"
          min={0}
          max={lengthM}
          step={0.1}
          ref={slider}
          onPointerDown={onSeek}
          onInput={(event) => {
            onSeek()
            playback.seek((event.currentTarget.valueAsNumber / lengthM) * playback.duration)
          }}
        />
      </div>
      <span ref={readout} aria-hidden="true" />
    </div>
  )
}
