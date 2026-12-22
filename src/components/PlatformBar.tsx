import { CarFront, RotateCcw } from 'lucide-react'
import { platforms } from '../data'
import type { Platform } from '../types'
import type { Setup } from '../state/setup'

type Props = {
  platform: Platform
  setup: Setup
  badge: string
  onPlatform: (p: Platform) => void
  onLayout: (id: string) => void
}

export default function PlatformBar({ platform, setup, badge, onPlatform, onLayout }: Props) {
  const layouts = platform.rearSuspensionLayouts
  return (
    <section className="platform-bar" aria-label="Vehicle configuration">
      <CarFront />
      <label>
        Vehicle platform
        <select
          value={platform.id}
          onChange={(e) => onPlatform(platforms.find((p) => p.id === e.target.value)!)}
        >
          {platforms.map((p) => (
            <option key={p.id} value={p.id}>
              {p.displayName}
            </option>
          ))}
        </select>
      </label>
      <div>
        Rear layout
        {layouts.length === 1 ? (
          <strong>{layouts[0].label}</strong>
        ) : (
          <select
            aria-label="Rear layout"
            value={setup.layout}
            onChange={(e) => onLayout(e.target.value)}
          >
            {layouts.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="setup-name">
        Active setup<strong>{badge}</strong>
      </div>
      <button className="action" onClick={() => onPlatform(platform)}>
        <RotateCcw /> Reset to OEM defaults
      </button>
    </section>
  )
}
