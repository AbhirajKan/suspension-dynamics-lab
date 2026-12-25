import { PageLink } from '../lib/navigation'
import { useState } from 'react'
import { SIDES, type RunSummary } from '../physics/analysis'
import { rollStiffness, camberAt } from '../physics/roll'
import { staticModal } from '../physics/staticModal'
import type { Setup } from '../state/setup'

export default function RollSheet({ setup }: { setup: Setup }) {
  const [inputs, setInputs] = useState({
    front: { track: '', bar: '0' },
    rear: { track: '', bar: '0' },
  })
  const modal = staticModal(setup)
  const stiffness = SIDES.map((side) => {
    const { track, bar } = inputs[side]
    return +track > 0 && bar !== '' && +bar >= 0 ? rollStiffness(modal[side].kw, +track, +bar) : null
  })
  const [f, r] = stiffness
  return (
    <details className="panel worksheet">
      <summary>Roll stiffness calculator</summary>
      <p>
        Enter measured track widths and installed anti-roll bar rates. Zero isolates the springs.{' '}
        <PageLink to="learn" hash="#geometry">
          Roll and camber explained
        </PageLink>
      </p>
      <table>
        <thead>
          <tr>
            <th>Axle</th>
            <th>Track (mm)</th>
            <th>Bar (N·m/°)</th>
            <th>Total (N·m/°)</th>
          </tr>
        </thead>
        <tbody>
          {SIDES.map((side, i) => (
            <tr key={side}>
              <th>{side}</th>
              {(['track', 'bar'] as const).map((k) => (
                <td key={k}>
                  <input
                    type="number"
                    min={k === 'bar' ? 0 : 1}
                    aria-label={side + ' ' + k}
                    value={inputs[side][k]}
                    onChange={(e) =>
                      setInputs({ ...inputs, [side]: { ...inputs[side], [k]: e.target.value } })
                    }
                  />
                </td>
              ))}
              <td>{stiffness[i]?.toFixed(1) ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <output>
        {f && r
          ? `Front elastic share ${((100 * f) / (f + r)).toFixed(1)}%`
          : 'Enter both axles for the front share.'}
      </output>
      <p>
        Spring contribution = wheel rate (N/m) × track² (m²) ÷ 2 × π/180. Assumes clear stops and
        rigid tyres. This separate worksheet excludes camber, lateral grip and transient roll. Inputs
        stay here and do not affect runs.
      </p>
    </details>
  )
}

export function CamberSheet({ summary }: { summary: RunSummary }) {
  const [values, setValues] = useState({
    front: { angle: '', gain: '' },
    rear: { angle: '', gain: '' },
  })
  return (
    <details className="panel worksheet">
      <summary>Camber through travel</summary>
      <p>
        Use measured static camber and change per 10 mm of bump. Negative angles tilt the top of the
        wheel inwards.
      </p>
      <table>
        <thead>
          <tr>
            <th>Axle</th>
            <th>Static (°)</th>
            <th>Gain (°/10 mm)</th>
            <th>Bump / droop (°)</th>
          </tr>
        </thead>
        <tbody>
          {SIDES.map((side) => {
            const { angle, gain } = values[side]
            const estimate = (x: number) => camberAt(+angle, +gain, x).toFixed(2)
            return (
              <tr key={side}>
                <th>{side}</th>
                {(['angle', 'gain'] as const).map((k) => (
                  <td key={k}>
                    <input
                      type="number"
                      step="0.05"
                      aria-label={side + ' camber ' + k}
                      value={values[side][k]}
                      onChange={(e) =>
                        setValues({ ...values, [side]: { ...values[side], [k]: e.target.value } })
                      }
                    />
                  </td>
                ))}
                <td>
                  {angle && gain
                    ? estimate(summary[side].maxBumpMm) + ' / ' + estimate(-summary[side].maxDroopMm)
                    : '—'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <small>
        Linear estimate at this run’s travel extremes, relative to the body. Use only within the
        measured range. Excludes steering and body roll. Inputs stay in this worksheet.
      </small>
    </details>
  )
}
