import { useCallback, useEffect, useMemo, useRef } from 'react'
import { drawStrut } from '../draw/strut'
import { SIDE_COLOR } from '../lib/theme'
import type { Playback } from '../lib/playback'
import { plain } from '../lib/scale'
import { useCanvas, type Paint } from '../lib/useCanvas'
import { staticLoadN, type AxleRun, type Side } from '../physics/analysis'
import { freeShock } from '../physics/bumpStop'
import { staticModal } from '../physics/staticModal'
import type { Setup } from '../state/setup'

type Props = { side: Side; setup: Setup; playback: Playback; run: AxleRun; architecture: string }

export default function CornerRig({ side, setup, playback, run, architecture }: Props) {
  const axle = setup[side]
  const freeMm = freeShock(axle, setup.full) * 1000
  const divorced = axle.springMR !== axle.damperMR
  const peakMm = run.maxBumpMm * axle.damperMR
  const load = useMemo(
    () => staticLoadN(staticModal(setup)[side], axle.unsprung),
    [setup, side, axle.unsprung],
  )

  const paint = useCallback<Paint>(
    (ctx, width, height, frame) => {
      const end = frame[side]
      drawStrut(ctx, width, height, {
        axle,
        full: setup.full,
        divorced,
        color: SIDE_COLOR[side],
        shaftMm: end.wheel * 1000 * axle.damperMR,
        freeMm,
        peakMm,
        kick: end.stop.contact && end.stop.kick,
      })
    },
    [axle, setup.full, divorced, side, freeMm, peakMm],
  )
  const canvas = useCanvas(playback, paint)

  const free = useRef<HTMLElement>(null)
  const speed = useRef<HTMLElement>(null)
  const zeta = useRef<HTMLElement>(null)
  const tyre = useRef<HTMLElement>(null)
  const state = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let last = 0
    return playback.subscribe((frame) => {
      // Text at about 12 Hz: fast enough to follow, slow enough to read.
      const now = performance.now()
      if (playback.playing && now - last < 80) return
      last = now
      const { stop, wheelVelocity, force } = frame[side]
      const status = !stop.contact ? 'clear' : stop.kick ? 'kick' : 'contact'
      if (free.current) free.current.textContent = plain(stop.remainingMm, 0)
      if (speed.current) speed.current.textContent = plain(wheelVelocity * axle.damperMR * 1000, 0)
      if (zeta.current) zeta.current.textContent = stop.zeta.toFixed(2)
      if (tyre.current) tyre.current.textContent = ((100 * (load + force)) / load).toFixed(0)
      if (state.current && state.current.dataset.state !== status) {
        state.current.dataset.state = status
        state.current.textContent =
          status === 'clear' ? 'Clear of stop' : status === 'kick' ? 'Bump-stop kick' : 'On the stop'
      }
    })
  }, [playback, side, axle.damperMR, load])

  const name = side === 'front' ? 'Front' : 'Rear'
  return (
    <section className={`corner ${side}`} aria-label={`${name} suspension corner`}>
      <header>
        <h2>
          <i className="key" />
          {name}
        </h2>
        <span ref={state} className="lamp" data-state="">
          –
        </span>
      </header>
      <p className="arch">{architecture}</p>
      <canvas ref={canvas} role="img" aria-label={`${name} damper, bump stop and spring cutaway`} />
      <dl>
        <div>
          <dt>Free travel</dt>
          <dd>
            <b ref={free}>–</b> mm
          </dd>
        </div>
        <div>
          <dt>Shaft speed</dt>
          <dd>
            <b ref={speed}>–</b> mm/s
          </dd>
        </div>
        <div>
          <dt>Effective ζ</dt>
          <dd>
            <b ref={zeta}>–</b>
          </dd>
        </div>
        <div>
          <dt>Tyre load</dt>
          <dd>
            <b ref={tyre}>–</b> %
          </dd>
        </div>
      </dl>
    </section>
  )
}
