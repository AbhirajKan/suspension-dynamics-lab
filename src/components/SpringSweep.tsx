import { useState } from 'react'
import { G } from '../physics/units'
import { springSweep, type SweepAxis } from '../state/sweep'
import type { Test, Run } from '../state/bench'
import type { Setup } from '../state/setup'
import type { Mode, Platform } from '../types'

type Props = {
  platform: Platform
  setup: Setup
  test: Test
  mode: Mode
  speed: number
  amplitude: number
  hold: boolean
  log: (rows: Pick<Run, 'setup' | 'result'>[]) => void
  apply: (s: Setup) => void
}
export default function SpringSweep({
  platform,
  setup,
  test,
  mode,
  speed,
  amplitude,
  hold,
  log,
  apply,
}: Props) {
  const [axis, setAxis] = useState<SweepAxis>('both')
  const [rows, setRows] = useState<ReturnType<typeof springSweep>>([])
  const peak = Math.max(
    ...rows.flatMap((r) => (r ? [r.result.frontCplv!, r.result.rearCplv!] : [])),
    0.001,
  )
  return (
    <section id="sweep" className="panel sweep">
      <h2>Spring sweep</h2>
      <div className="tools">
        <select
          aria-label="Springs to sweep"
          value={axis}
          onChange={(e) => {
            setRows([])
            setAxis(e.target.value as SweepAxis)
          }}
        >
          <option value="both">Both axles</option>
          <option value="front">Front only</option>
          <option value="rear">Rear only</option>
        </select>
        <button
          onClick={() => setRows(springSweep(platform, setup, test, mode, speed, amplitude, hold, axis))}
        >
          Test ±1 kgf/mm
        </button>
      </div>
      <p>
        {hold ? 'Same dampers, variable ζ.' : 'Same ζ, re-valved dampers.'} Lower variation means
        steadier vertical tyre loads. All pairs are front / rear.
      </p>
      {rows.length > 0 && (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>kgf/mm</th>
                <th>ζ</th>
                <th>Ride Hz</th>
                <th>Load variation</th>
                <th>RMS g</th>
                <th>Test</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) =>
                r ? (
                  <tr key={i}>
                    <th>
                      {(r.setup.front.spring / G).toFixed(1)} / {(r.setup.rear.spring / G).toFixed(1)}
                    </th>
                    <td>
                      {r.setup.front.zeta.toFixed(2)} / {r.setup.rear.zeta.toFixed(2)}
                    </td>
                    <td>
                      {r.result.frontHz.toFixed(2)} / {r.result.rearHz.toFixed(2)}
                    </td>
                    <td>
                      {[r.result.frontCplv!, r.result.rearCplv!].map((v, j) => (
                        <div className="bar" key={j}>
                          <i
                            style={{
                              width: (100 * v) / peak + '%',
                              background: j ? 'var(--rear)' : 'var(--front)',
                            }}
                          />
                          {(100 * v).toFixed(1)}%
                        </div>
                      ))}
                    </td>
                    <td>{r.result.heaveRmsG.toFixed(3)}</td>
                    <td>
                      {i === 1 ? 'Current' : <button onClick={() => apply(r.setup)}>Apply</button>}
                    </td>
                  </tr>
                ) : (
                  <tr key={i}>
                    <td colSpan={6}>{i === 0 ? 'Softer' : 'Stiffer'} pair outside spring limits</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > 0 && <button onClick={() => log(rows.filter((r) => r !== null))}>Log sweep</button>}
    </section>
  )
}
