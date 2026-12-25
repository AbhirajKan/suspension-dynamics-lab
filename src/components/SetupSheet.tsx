import { Explain } from './Explain'
import { useEffect, useState, type CSSProperties } from 'react'
import { Minus, Plus } from 'lucide-react'
import { PRESETS } from '../physics/bumpStop'
import { DAMPER_PROFILES, type DamperProfileId } from '../physics/damper'
import { SIDES, type Side } from '../physics/analysis'
import { staticModal } from '../physics/staticModal'
import { G } from '../physics/units'
import type { Setup } from '../state/setup'
import type { Platform } from '../types'

type Range = Platform['sliderBounds']['massKg']
type Field =
  | 'spring'
  | 'tyre'
  | 'zeta'
  | 'stopMm'
  | 'stiffness'
  | 'packerMm'
  | 'dropMm'
  | 'springMR'
  | 'damperMR'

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
    const next = Math.min(range.max, Math.max(range.min, Number(raw.toFixed(4))))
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
          onBlur={() => (draft === shown || !draft.trim() ? setDraft(shown) : commit(Number(draft)))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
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
  hold: boolean
  onHold: (hold: boolean) => void
  onChange: (next: Setup) => void
}

export default function SetupSheet({ platform, setup: s, reference, hold, onHold, onChange }: Props) {
  const [kg, setKg] = useState(false)
  const b = platform.sliderBounds
  const modal = staticModal(s)
  const springBounds = (bounds: Range) =>
    kg ? { min: bounds.min / G, max: bounds.max / G, step: 0.1 } : bounds
  const row = (field: Field, label: string, unit: string, front: Range, rear = front, digits = 0) => (
    <div className="row">
      <h3>
        {label} <small>{unit}</small>
        {field === 'spring' && <Explain topic="springs" />}
        {field === 'zeta' && <Explain topic="dampers" />}
        {field === 'stopMm' && <Explain topic="travel" />}
      </h3>
      {SIDES.map((side) => (
        <div key={side}>
          <Control
            side={side}
            label={`${side === 'front' ? 'Front' : 'Rear'} ${label.toLowerCase()}`}
            value={s[side][field] / (field === 'spring' && kg ? G : 1)}
            range={
              field === 'zeta'
                ? {
                    ...b.zeta,
                    min: Math.min(b.zeta.min, s[side].zeta),
                    max: Math.max(b.zeta.max, s[side].zeta),
                  }
                : side === 'front'
                  ? front
                  : rear
            }
            digits={digits}
            was={reference ? reference[side][field] / (field === 'spring' && kg ? G : 1) : null}
            onChange={(n) => {
              const bounds = side === 'front' ? b.springRateFrontNmm : b.springRateRearNmm
              const value =
                field === 'spring' && kg ? Math.max(bounds.min, Math.min(bounds.max, n * G)) : n
              onChange({ ...s, [side]: { ...s[side], [field]: value } })
            }}
          />
          {field === 'spring' && (
            <small className="alt">
              {kg ? s[side].spring.toFixed(1) + ' N/mm' : (s[side].spring / G).toFixed(2) + ' kgf/mm'}
            </small>
          )}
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
        <label className="check">
          <input type="checkbox" checked={hold} onChange={(e) => onHold(e.target.checked)} />
          <span>
            Keep my dampers
            <small>
              {hold
                ? 'Editing springs, mass, tyres or ratios holds shaft force at each speed. ζ adjusts.'
                : 'Hold ζ instead. Changing spring rates now re-valves the dampers.'}
            </small>
          </span>
        </label>
        <div className="segments" role="group" aria-label="Spring units">
          <button aria-pressed={!kg} onClick={() => setKg(false)}>
            N/mm
          </button>
          <button aria-pressed={kg} onClick={() => setKg(true)}>
            kgf/mm
          </button>
        </div>
        {row(
          'spring',
          'Spring rate',
          kg ? 'kgf/mm' : 'N/mm',
          springBounds(b.springRateFrontNmm),
          springBounds(b.springRateRearNmm),
          kg ? 2 : 1,
        )}
        {row('zeta', 'Damping ratio', 'ζ', b.zeta, b.zeta, 2)}
        <div className="row">
          <h3>
            Shaft damping <small>nominal N·s/m</small>
          </h3>
          {SIDES.map((side) => (
            <strong key={side}>{(modal[side].c / s[side].damperMR ** 2).toFixed(0)}</strong>
          ))}
          <h3>Damper valving</h3>
          {SIDES.map((side) => (
            <select
              key={side}
              aria-label={side + ' damper valving'}
              value={s[side].profile ?? s.valving}
              onChange={(e) =>
                onChange({ ...s, [side]: { ...s[side], profile: e.target.value as DamperProfileId } })
              }
            >
              {Object.values(DAMPER_PROFILES).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          ))}
        </div>
        {(['bumpScale', 'reboundScale'] as const).map((key) => (
          <div key={key} className="row">
            <h3>
              {key === 'bumpScale' ? 'Bump' : 'Rebound'} <small>× preset force</small>
            </h3>
            {SIDES.map((side) => (
              <Control
                key={side}
                side={side}
                label={side + (key === 'bumpScale' ? ' bump factor' : ' rebound factor')}
                range={{ min: 0.5, max: 1.5, step: 0.05 }}
                digits={2}
                value={s[side][key] ?? 1}
                was={reference ? (reference[side][key] ?? 1) : null}
                onChange={(n) => onChange({ ...s, [side]: { ...s[side], [key]: n } })}
              />
            ))}
          </div>
        ))}
        <small>
          Changing ζ or these factors alters the force curve. Use dyno data to relate factors to
          adjuster clicks.
        </small>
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
      </details>
      <details>
        <summary>Motion ratios &amp; equations</summary>
        <p>
          Use component movement divided by wheel travel. On a concentric coilover enter the same
          measured ratio for both.
        </p>
        {row('springMR', 'Spring ratio', 'mm/mm', { min: 0.5, max: 1.1, step: 0.01 }, undefined, 3)}
        {row('damperMR', 'Damper ratio', 'mm/mm', { min: 0.5, max: 1.1, step: 0.01 }, undefined, 3)}
        <p>
          Wheel rate = spring rate × spring ratio². Ride rate combines the wheel and tyre in series.
        </p>
        {SIDES.map((side) => {
          const c = modal[side]
          return (
            <p key={side}>
              <strong>{side === 'front' ? 'Front' : 'Rear'}</strong> · {s[side].spring.toFixed(1)} ×{' '}
              {s[side].springMR}² = {(c.kw / 1000).toFixed(1)} N/mm. With tyre, √({c.kr.toFixed(0)}{' '}
              N/m ÷ {c.mass.toFixed(1)} kg) ÷ 2π = {c.hz.toFixed(2)} Hz.
            </p>
          )
        })}
        <p>
          Nominal ζ = wheel damping ÷ (2 × √(ride rate × sprung mass)). Shaft damping = wheel damping
          ÷ damper ratio².
        </p>
      </details>
    </section>
  )
}
