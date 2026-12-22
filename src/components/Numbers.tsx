import type { ReactNode } from 'react'
import type { RunSummary } from '../physics/analysis'
import { staticModal, type Modal } from '../physics/staticModal'
import type { Setup } from '../state/setup'

type Props = {
  setup: Setup
  summary: RunSummary
  reference: { name: string; setup: Setup; summary: RunSummary } | null
}

const REGIMES: Record<Modal['regime'], string> = {
  'flat-ride': 'Flat ride',
  neutral: 'Neutral',
  'pitch-prone': 'Pitch prone',
}

function explain(modal: Modal): string {
  if (modal.regime === 'neutral') {
    return 'The two frequencies are nearly equal, so the rear can’t catch the front at normal road speeds and some pitch remains.'
  }
  if (modal.syncKmh === null) {
    return 'The rear is slower than the front, so the axles never fall into step and the car tends to pitch.'
  }
  return `The rear catches the front after one bump at about ${modal.syncKmh.toFixed(0)} km/h.`
}

function Cell({ now, was, digits }: { now: number; was: number | null; digits: number }) {
  const text = now.toFixed(digits)
  const before = was === null ? null : was.toFixed(digits)
  return (
    <td>
      {text}
      <small>{before !== null && before !== text ? before : ''}</small>
    </td>
  )
}

function Head({ title }: { title: string }) {
  return (
    <thead>
      <tr>
        <th scope="col">{title}</th>
        <th scope="col">
          <i className="key front" /> Front
        </th>
        <th scope="col">
          <i className="key rear" /> Rear
        </th>
      </tr>
    </thead>
  )
}

export default function Numbers({ setup, summary, reference }: Props) {
  const modal = staticModal(setup)
  const ref = reference ? staticModal(reference.setup) : null
  const corner = (
    label: string,
    unit: string,
    digits: number,
    read: (m: Modal['front']) => number,
  ): ReactNode => (
    <tr>
      <th scope="row">
        {label} <small>{unit}</small>
      </th>
      <Cell now={read(modal.front)} was={ref && read(ref.front)} digits={digits} />
      <Cell now={read(modal.rear)} was={ref && read(ref.rear)} digits={digits} />
    </tr>
  )
  const used = (
    label: string,
    unit: string,
    digits: number,
    read: (r: RunSummary['front']) => number,
  ): ReactNode => (
    <tr>
      <th scope="row">
        {label} <small>{unit}</small>
      </th>
      <Cell now={read(summary.front)} was={reference && read(reference.summary.front)} digits={digits} />
      <Cell now={read(summary.rear)} was={reference && read(reference.summary.rear)} digits={digits} />
    </tr>
  )
  const lifting = Math.min(summary.front.minLoad, summary.rear.minLoad) <= 0

  return (
    <section className="panel numbers" aria-labelledby="numbers-title">
      <header>
        <h2 id="numbers-title">Numbers</h2>
        {reference && <small>Small figures: {reference.name}</small>}
      </header>
      <div className="numbers-pair">
        <table>
          <Head title="At rest" />
          <tbody>
            {corner('Ride frequency', 'Hz', 2, (c) => c.hz)}
            {corner('Damped frequency', 'Hz', 2, (c) => c.dampedHz)}
            {corner('Wheel rate', 'N/mm', 1, (c) => c.kw / 1000)}
            {corner('Ride rate with tyre', 'N/mm', 1, (c) => c.kr / 1000)}
            {corner('Damping at the wheel', 'N·s/m', 0, (c) => c.c)}
            {corner('Static sag', 'mm', 0, (c) => c.sagMm)}
            {corner('Sprung mass per corner', 'kg', 0, (c) => c.mass)}
          </tbody>
        </table>
        <div>
          <table>
            <Head title="In this run" />
            <tbody>
              {used('Deepest bump', 'mm', 0, (r) => r.maxBumpMm)}
              {used('Deepest droop', 'mm', 0, (r) => r.maxDroopMm)}
              {used('Time on the stop', '%', 0, (r) => r.stopShare * 100)}
              {used('Lowest tyre load', '%', 0, (r) => r.minLoad * 100)}
            </tbody>
          </table>
          {lifting && (
            <p className="alert">
              Tyre load reaches zero, so a wheel would leave the road here. The model keeps it in
              contact, so treat the landing as optimistic.
            </p>
          )}
          <dl className="facts">
            <div>
              <dt>Body acceleration</dt>
              <dd>
                {summary.heaveRmsG.toFixed(3)} g RMS
                {reference && <small>was {reference.summary.heaveRmsG.toFixed(3)}</small>}
              </dd>
            </div>
            <div>
              <dt>Pitch range</dt>
              <dd>
                {summary.pitchRangeDeg.toFixed(2)}°
                {reference && <small>was {reference.summary.pitchRangeDeg.toFixed(2)}°</small>}
              </dd>
            </div>
            <div className="full">
              <dt>Olley flat ride, frequency ratio {modal.ratio.toFixed(2)}</dt>
              <dd>{REGIMES[modal.regime]}</dd>
              <p>{explain(modal)}</p>
            </div>
          </dl>
        </div>
      </div>
    </section>
  )
}
