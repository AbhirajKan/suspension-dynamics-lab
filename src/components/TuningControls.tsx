import { useState } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import type { Platform } from '../types'
import { PRESETS } from '../physics/bumpStop'
import type { Axle, Setup } from '../state/setup'
import { G } from '../physics/units'

type Props = { platform: Platform; setup: Setup; onChange: (next: Setup) => void }
type Range = Platform['sliderBounds']['massKg']
type Field = 'spring' | 'tyre' | 'zeta' | 'stopMm' | 'stiffness' | 'packerMm' | 'dropMm'

function Slider({
  label,
  value,
  range,
  update,
}: {
  label: string
  value: number
  range: Range
  update: (n: number) => void
}) {
  return (
    <input
      type="range"
      style={
        {
          '--fill':
            (range.max > range.min
              ? Math.min(100, Math.max(0, (100 * (value - range.min)) / (range.max - range.min)))
              : 0) + '%',
        } as React.CSSProperties
      }
      aria-label={label}
      {...range}
      value={value}
      aria-valuetext={String(Number(value.toFixed(3)))}
      onChange={(e) => update(e.target.valueAsNumber)}
    />
  )
}

export default function TuningControls({ platform, setup: s, onChange }: Props) {
  const [tab, setTab] = useState('Springs')
  const b = platform.sliderBounds
  const sides = ['front', 'rear'] as const
  function pair(field: Field, label: string, unit: string, front: Range, rear = front) {
    return (
      <div className="pair">
        <h3>
          {label} <small>{unit}</small>
        </h3>
        {sides.map((side) => {
          const axle = s[side],
            value = axle[field]
          return (
            <div key={side} className={side}>
              <output>{field === 'zeta' ? value.toFixed(2) : Number(value.toFixed(1))}</output>
              {field === 'spring' && <small>{(value / G).toFixed(2)} kgf/mm</small>}
              <Slider
                label={side + ' ' + label}
                value={value}
                range={side === 'front' ? front : rear}
                update={(n) => onChange({ ...s, [side]: { ...axle, [field]: n } })}
              />
            </div>
          )
        })}
      </div>
    )
  }
  return (
    <section className="panel tuning">
      <h2>
        <SlidersHorizontal />
        Setup tuning
      </h2>
      <div className="segments">
        {['Springs', 'Stops', 'Vehicle'].map((t) => (
          <button key={t} onClick={() => setTab(t)} aria-pressed={t === tab}>
            {t}
          </button>
        ))}
      </div>
      <div className="axles">
        <b>Front</b>
        <b>Rear</b>
      </div>
      {tab === 'Springs' && (
        <>
          {pair('spring', 'Spring rate', 'N/mm', b.springRateFrontNmm, b.springRateRearNmm)}
          {pair('zeta', 'Damping ratio', 'ζ', b.zeta)}
          {pair('tyre', 'Tyre rate', 'N/mm', b.tyreRateNmm)}
        </>
      )}
      {tab === 'Stops' && (
        <>
          {pair('stopMm', 'Bump-stop length', 'mm', b.bumpStopLengthMm)}
          <div className="pair">
            <h3>MCU preset</h3>
            {sides.map((side) => (
              <select
                key={side}
                value={s[side].stiffness === PRESETS[s[side].preset].progressive ? s[side].preset : ''}
                aria-label={side + ' MCU preset'}
                onChange={(e) => {
                  const preset = e.target.value as keyof typeof PRESETS
                  const axle: Axle = { ...s[side], preset, stiffness: PRESETS[preset].progressive }
                  onChange({ ...s, [side]: axle })
                }}
              >
                <option disabled value="">
                  Adjusted
                </option>
                {Object.keys(PRESETS).map((key) => (
                  <option key={key} value={key}>
                    {key.replace('-', ' ')}
                  </option>
                ))}
              </select>
            ))}
          </div>
          {pair('stiffness', 'MCU stiffness', 'N/mm', b.mcuStiffnessNmm)}
          {pair('packerMm', 'Packers', 'mm', b.packerMm)}
          {pair('dropMm', 'Lowering drop', 'mm', b.loweringDropMm)}
          <label>
            <input
              type="checkbox"
              checked={s.full}
              onChange={(e) => onChange({ ...s, full: e.target.checked })}
            />{' '}
            Full-body coilover
          </label>
        </>
      )}
      {tab === 'Vehicle' && (
        <>
          <div className="pair">
            <h3>Weight split</h3>
            <output className="front">{Number(s.frontPct.toFixed(1))}%</output>
            <output className="rear">{Number((100 - s.frontPct).toFixed(1))}%</output>
            <Slider
              label="Front weight percentage"
              value={s.frontPct}
              range={b.frontWeightPercent}
              update={(frontPct) => onChange({ ...s, frontPct })}
            />
          </div>
          <div className="pair">
            <h3>
              Vehicle mass <output>{s.massKg} kg</output>
            </h3>
            <Slider
              label="Vehicle mass"
              value={s.massKg}
              range={b.massKg}
              update={(massKg) => onChange({ ...s, massKg })}
            />
          </div>
          <div className="pair">
            <h3>
              Wheelbase <output>{s.baseMm} mm</output>
            </h3>
            {sides.map((side) => (
              <div key={side} className={side}>
                Spring MR {s[side].springMR}
                <br />
                Damper MR {s[side].damperMR}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
