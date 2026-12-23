import { useEffect, useState, type CSSProperties } from 'react'
import { Minus, Plus } from 'lucide-react'
import { PRESETS } from '../physics/bumpStop'
import { DAMPER_PROFILES, type DamperProfileId } from '../physics/damper'
import { SIDES, type Side } from '../physics/analysis'
import { G } from '../physics/units'
import type { Setup } from '../state/setup'
import type { Platform } from '../types'

type Range = Platform['sliderBounds']['massKg']
type Field = 'spring' | 'tyre' | 'zeta' | 'stopMm' | 'stiffness' | 'packerMm' | 'dropMm'

function Control({
  label,
  value,
  range,
  digits = 0,
  was,
  side,
  onChange,
}: {
  label: string
  value: number
  range: Range
  digits?: number
  was: number | null
  side?: Side
  onChange: (n: number) => void
}) {
  const shown = String(Number(value.toFixed(Math.max(digits, 1))))
  const [draft, setDraft] = useState(shown)
  useEffect(() => setDraft(shown), [shown])
  const commit = (raw: number) => {
    if (!Number.isFinite(raw)) return setDraft(shown)
    const next = Number(Math.min(range.max, Math.max(range.min, raw)).toFixed(4))
    setDraft(String(next))
    if (next !== value) onChange(next)
  }
  const place = (n: number) =>
    `${range.max > range.min ? Math.min(100, Math.max(0, (100 * (n - range.min)) / (range.max - range.min))) : 0}%`
  return (
    <div className={`control ${side ?? ''}`}>
      <div className="stepper">
        <button
          aria-label={`Lower ${label}`}
          onClick={() => commit(value - range.step)}
          disabled={value <= range.min}
        >
          <Minus />
        </button>
        <input
          inputMode="decimal"
          aria-label={label}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={() => commit(Number(draft))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit(Number(draft))
            if (e.key === 'Escape') setDraft(shown)
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault()
              commit(value + (e.key === 'ArrowUp' ? 1 : -1) * range.step * (e.shiftKey ? 10 : 1))
            }
          }}
        />
        <button
          aria-label={`Raise ${label}`}
          onClick={() => commit(value + range.step)}
          disabled={value >= range.max}
        >
          <Plus />
        </button>
      </div>
      <div className="track" style={{ '--at': place(value) } as CSSProperties}>
        <input
          type="range"
          aria-label={`${label} slider`}
          {...range}
          value={value}
          onChange={(e) => onChange(e.target.valueAsNumber)}
        />
        {was !== null && was !== value && (
          <span
            className="was"
            style={{ left: place(was) }}
            title={`Reference: ${Number(was.toFixed(2))}`}
          />
        )}
      </div>
    </div>
  )
}

type Props = {
  platform: Platform
  setup: Setup
  reference: Setup | null
  onChange: (next: Setup) => void
}

export default function SetupSheet({ platform, setup: s, reference, onChange }: Props) {
  const b = platform.sliderBounds
  const row = (field: Field, label: string, unit: string, front: Range, rear = front, digits = 0) => (
    <div className="row">
      <h3>
        {label} <small>{unit}</small>
      </h3>
      {SIDES.map((side) => (
        <div key={side}>
          <Control
            side={side}
            label={`${side === 'front' ? 'Front' : 'Rear'} ${label.toLowerCase()}`}
            value={s[side][field]}
            range={side === 'front' ? front : rear}
            digits={digits}
            was={reference ? reference[side][field] : null}
            onChange={(n) => onChange({ ...s, [side]: { ...s[side], [field]: n } })}
          />
          {field === 'spring' && <small className="alt">{(s[side].spring / G).toFixed(1)} kgf/mm</small>}
        </div>
      ))}
    </div>
  )
  const single = (
    label: string,
    unit: string,
    value: number,
    range: Range,
    was: number | null,
    set: (n: number) => void,
  ) => (
    <div className="row wide">
      <h3>
        {label} <small>{unit}</small>
      </h3>
      <Control label={label} value={value} range={range} was={was} digits={1} onChange={set} />
    </div>
  )

  return (
    <section className="panel sheet" aria-labelledby="sheet-title">
      <header>
        <h2 id="sheet-title">Setup sheet</h2>
        <div className="columns" aria-hidden="true">
          <span>
            <i className="key front" /> Front
          </span>
          <span>
            <i className="key rear" /> Rear
          </span>
        </div>
      </header>
      <details open>
        <summary>Springs and dampers</summary>
        {row('spring', 'Spring rate', 'N/mm', b.springRateFrontNmm, b.springRateRearNmm)}
        {row('zeta', 'Damping ratio', 'ζ', b.zeta, b.zeta, 2)}
        <div className="row wide">
          <h3>Damper valving</h3>
          <select
            aria-label="Damper valving"
            value={s.valving}
            onChange={(e) => onChange({ ...s, valving: e.target.value as DamperProfileId })}
          >
            {(Object.keys(DAMPER_PROFILES) as DamperProfileId[]).map((id) => (
              <option key={id} value={id}>
                {DAMPER_PROFILES[id].label}
              </option>
            ))}
          </select>
        </div>
      </details>
      <details open>
        <summary>Bump stops and ride height</summary>
        {row('dropMm', 'Lowering', 'mm', b.loweringDropMm)}
        {row('stopMm', 'Stop length', 'mm', b.bumpStopLengthMm)}
        {row('packerMm', 'Packers', 'mm', b.packerMm)}
        <div className="row">
          <h3>Stop material</h3>
          {SIDES.map((side) => (
            <select
              key={side}
              aria-label={`${side === 'front' ? 'Front' : 'Rear'} stop material`}
              value={s[side].stiffness === PRESETS[s[side].preset].progressive ? s[side].preset : ''}
              onChange={(e) => {
                const preset = e.target.value as keyof typeof PRESETS
                onChange({
                  ...s,
                  [side]: { ...s[side], preset, stiffness: PRESETS[preset].progressive },
                })
              }}
            >
              <option disabled value="">
                Adjusted
              </option>
              <option value="soft-street">Soft street</option>
              <option value="oem-medium">OEM medium</option>
              <option value="firm-track">Firm track</option>
            </select>
          ))}
        </div>
        {row('stiffness', 'Stop stiffness', 'N/mm', b.mcuStiffnessNmm)}
        <label className="check">
          <input
            type="checkbox"
            checked={s.full}
            onChange={(e) => onChange({ ...s, full: e.target.checked })}
          />
          <span>
            Full-body coilover
            <small>Height is set at the lower mount, so lowering doesn’t use up damper travel.</small>
          </span>
        </label>
      </details>
      <details>
        <summary>Tyres and mass</summary>
        {row('tyre', 'Tyre rate', 'N/mm', b.tyreRateNmm)}
        {single('Vehicle mass', 'kg', s.massKg, b.massKg, reference?.massKg ?? null, (massKg) =>
          onChange({ ...s, massKg }),
        )}
        {single(
          'Front weight',
          '%',
          s.frontPct,
          b.frontWeightPercent,
          reference?.frontPct ?? null,
          (frontPct) => onChange({ ...s, frontPct }),
        )}
        <div className="row fixed">
          <h3>Motion ratios</h3>
          {SIDES.map((side) => (
            <p key={side}>
              Spring {s[side].springMR}, damper {s[side].damperMR}
            </p>
          ))}
        </div>
      </details>
    </section>
  )
}
