import { staticModal } from '../physics/staticModal'
import { useMemo, useCallback } from 'react'
import { drawBody, drawUnderside, drawWheel, tyreSize } from '../draw/car'
import { drawCoils } from '../draw/strut'
import { COLORS, SIDE_COLOR } from '../lib/theme'
import type { Playback } from '../lib/playback'
import { useCanvas, type Paint } from '../lib/useCanvas'
import { roadAt } from '../physics/roadProfile'
import type { Frame } from '../physics/solver2dof'
import type { Setup } from '../state/setup'
import type { Body, Platform, Road } from '../types'

type Props = {
  platform: Platform
  body: Body
  setup: Setup
  playback: Playback
  paint: string
  /** Road under test, or null when the car is on a rig sweep. */
  road: Road | null
  speedKmh: number
  view: 'road' | 'rig'
  xray: boolean
  motion: number
}

type Ctx = CanvasRenderingContext2D
const font = (size: number, weight = 500) =>
  `${weight} ${size}px 'Sofia Sans Semi Condensed Variable', sans-serif`

function drawWall(ctx: Ctx, width: number, ground: number, px: number, labelFromMm: number) {
  const g = ctx.createLinearGradient(0, 0, 0, ground)
  g.addColorStop(0, '#e5ecec')
  g.addColorStop(1, '#fbfcfa')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, width, ground)
  // Height board: one line every 100 mm, labelled every 500 mm.
  ctx.textBaseline = 'middle'
  ctx.font = font(13)
  for (let mm = 100; ground - mm * px > 6; mm += 100) {
    const y = Math.round(ground - mm * px) + 0.5
    const major = mm % 500 === 0
    const labelled = major && mm > labelFromMm
    ctx.strokeStyle = major ? '#bdcece' : '#dce4e4'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(labelled ? 64 : 0, y)
    ctx.lineTo(width, y)
    ctx.stroke()
    if (labelled) {
      ctx.fillStyle = COLORS.ink2
      ctx.textAlign = 'left'
      ctx.fillText(`${mm} mm`, 10, y)
    }
  }
}

function drawRoad(
  ctx: Ctx,
  size: { width: number; height: number },
  road: Road,
  frontX: number,
  ground: number,
  px: number,
  motion: number,
  travelM: number,
): Path2D {
  const { width, height } = size
  const pxM = px * 1000
  const at = (x: number) => travelM + (x - frontX) / pxM
  const top = (x: number) => ground - roadAt(road, at(x)).height * pxM * motion
  const surface = new Path2D()
  surface.moveTo(0, height)
  for (let x = 0; x <= width + 4; x += 4) surface.lineTo(x, top(x))
  surface.lineTo(width, height)
  surface.closePath()
  const g = ctx.createLinearGradient(0, ground - 20, 0, height)
  g.addColorStop(0, '#3c4643')
  g.addColorStop(0.12, '#2b3431')
  g.addColorStop(1, '#1d2523')
  ctx.fillStyle = g
  ctx.fill(surface)
  ctx.strokeStyle = '#121816'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  for (let x = 0; x <= width + 4; x += 4) {
    if (x === 0) ctx.moveTo(x, top(x))
    else ctx.lineTo(x, top(x))
  }
  ctx.stroke()

  // Metre pegs, then the name of each feature as it passes underneath.
  ctx.strokeStyle = 'rgb(255 255 255 / 0.28)'
  ctx.lineWidth = 1
  for (let m = Math.ceil(at(0)); m <= at(width); m += 1) {
    const x = frontX + (m - travelM) * pxM
    ctx.beginPath()
    ctx.moveTo(x, top(x) + 5)
    ctx.lineTo(x, top(x) + (m % 5 === 0 ? 15 : 9))
    ctx.stroke()
  }
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const lap = road.lengthM
  for (let n = Math.floor(at(0) / lap); n <= Math.floor(at(width) / lap); n += 1) {
    for (const f of road.features) {
      const from = frontX + (n * lap + f.startM - travelM) * pxM
      const to = from + f.lengthM * pxM
      if (to < 0 || from > width) continue
      const y = Math.min(
        height - 56,
        ground + 30 + Math.abs(f.amplitudeMm) * px * motion * (f.amplitudeMm < 0 ? 1 : 0),
      )
      ctx.strokeStyle = COLORS.signal
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(from, y - 5)
      ctx.lineTo(from, y)
      ctx.lineTo(to, y)
      ctx.lineTo(to, y - 5)
      ctx.stroke()
      const label = `${f.label ?? f.type}, ${Math.abs(f.amplitudeMm)} mm`
      ctx.font = font(14, 600)
      const half = ctx.measureText(label).width / 2 + 8
      const x = Math.min(Math.max((from + to) / 2, Math.max(from, 0) + half), Math.min(to, width) - half)
      if (Math.min(to, width) - Math.max(from, 0) < half * 1.1 && f.lengthM * pxM > half * 2) continue
      ctx.fillStyle = '#fbfcfa'
      ctx.fillText(label, f.lengthM * pxM > half * 2 ? x : (from + to) / 2, y + 15)
    }
  }
  return surface
}

function drawPost(
  ctx: Ctx,
  x: number,
  ground: number,
  lift: number,
  height: number,
  px: number,
  color: string,
) {
  const pan = ground - lift
  const w = 560 * px
  ctx.save()
  // Fixed hydraulic body, then the ram, then the wheel pan that carries the tyre.
  const bodyTop = ground + 200 * px
  ctx.fillStyle = '#5d6965'
  ctx.fillRect(x - 260 * px, height - 40, 520 * px, 9)
  const cyl = ctx.createLinearGradient(x - 90 * px, 0, x + 90 * px, 0)
  cyl.addColorStop(0, '#b98a00')
  cyl.addColorStop(0.35, '#ffd84d')
  cyl.addColorStop(1, '#9c7400')
  ctx.fillStyle = cyl
  ctx.fillRect(x - 90 * px, bodyTop, 180 * px, height - bodyTop - 40)
  const rod = ctx.createLinearGradient(x - 42 * px, 0, x + 42 * px, 0)
  rod.addColorStop(0, '#8b9595')
  rod.addColorStop(0.4, '#f4f6f5')
  rod.addColorStop(1, '#7d8787')
  ctx.fillStyle = rod
  ctx.fillRect(x - 42 * px, pan + 30 * px, 84 * px, bodyTop - pan)
  ctx.fillStyle = '#20282b'
  ctx.fillRect(x - 104 * px, bodyTop - 6, 208 * px, 12)
  ctx.fillStyle = '#39443f'
  ctx.beginPath()
  ctx.roundRect(x - w / 2, pan, w, 46 * px, 3)
  ctx.fill()
  ctx.fillStyle = color
  ctx.fillRect(x - w / 2, pan, w, Math.max(2, 9 * px))
  ctx.restore()
}

function drawGeometry(ctx: Ctx, rearX: number, frontX: number, y: number, setup: Setup) {
  ctx.strokeStyle = '#c9d2c9'
  ctx.fillStyle = '#fbfcfa'
  ctx.lineWidth = 1.25
  ctx.beginPath()
  ctx.moveTo(rearX, y)
  ctx.lineTo(frontX, y)
  for (const x of [rearX, frontX]) {
    ctx.moveTo(x, y - 7)
    ctx.lineTo(x, y + 7)
  }
  ctx.stroke()
  const cg = rearX + (frontX - rearX) * (setup.frontPct / 100)
  ctx.save()
  ctx.translate(cg, y)
  ctx.beginPath()
  ctx.arc(0, 0, 8, 0, Math.PI * 2)
  ctx.fillStyle = '#fbfcfa'
  ctx.fill()
  ctx.fillStyle = '#121816'
  for (const start of [0, Math.PI]) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, 6.5, start, start + Math.PI / 2)
    ctx.fill()
  }
  ctx.restore()
  ctx.font = font(14)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const size = `${setup.baseMm.toLocaleString('en-AU')} mm`
  const long = `Wheelbase ${size}`
  const text = ctx.measureText(long).width + 40 < cg - rearX ? long : size
  const half = ctx.measureText(text).width / 2 + 8
  // A short wheelbase on a narrow canvas leaves too little room next to the CG marker.
  const x = cg - rearX < 2 * half + 15 ? rearX - half - 7 : (rearX + cg) / 2
  ctx.fillStyle = '#212a27'
  ctx.fillRect(x - half, y - 9, half * 2, 18)
  ctx.fillStyle = '#fbfcfa'
  ctx.fillText(text, x, y)
  const split = `${setup.frontPct}% front`
  const splitHalf = ctx.measureText(split).width / 2 + 6
  const splitX = cg + 18 + splitHalf
  if (splitX + splitHalf < frontX - 6) {
    ctx.fillStyle = '#212a27'
    ctx.fillRect(splitX - splitHalf, y - 9, splitHalf * 2, 18)
    ctx.fillStyle = '#fbfcfa'
    ctx.fillText(split, splitX, y)
  }
}

function drawInternals(
  ctx: Ctx,
  wheelbase: number,
  setup: Setup,
  frame: Frame,
  radii: [number, number],
) {
  // Side-view pick-up points; the wheel end moves with the wheel, the top stays with the body.
  for (const side of ['front', 'rear'] as const) {
    const axle = setup[side]
    const front = side === 'front'
    const x = front ? wheelbase : 0
    const hub = -(front ? radii[1] : radii[0])
    const travel = frame[side].wheel * 1000 + axle.dropMm
    const top: [number, number] = [x + (front ? -58 : 40), front ? -845 : -800]
    const foot: [number, number] = [x + (front ? -12 : 10), hub + 20 - travel]
    const angle = Math.atan2(foot[0] - top[0], foot[1] - top[1])
    const length = Math.hypot(foot[0] - top[0], foot[1] - top[1])
    ctx.save()
    ctx.translate(...top)
    ctx.rotate(-angle)
    const damper = () => {
      ctx.fillStyle = '#dfe4e3'
      ctx.fillRect(-11, 0, 22, length)
      ctx.fillStyle = '#48545a'
      ctx.fillRect(-27, length - 250, 54, 250)
      if (axle.stopMm > 0) {
        ctx.fillStyle = frame[side].stop.contact ? COLORS.fail : '#d9a441'
        ctx.fillRect(-24, 6 + axle.packerMm, 48, axle.stopMm)
      }
    }
    if (!front && axle.springMR !== axle.damperMR) damper()
    else
      drawCoils(ctx, 0, 4, length - 150, setup.full ? 100 : 136, axle.spring, SIDE_COLOR[side], damper)
    ctx.fillStyle = '#2f3a35'
    ctx.fillRect(-72, -12, 144, 14)
    ctx.restore()
    if (!front && axle.springMR !== axle.damperMR) {
      drawCoils(ctx, x + 190, -640, -400 - travel * axle.springMR, 116, axle.spring, SIDE_COLOR[side])
    }
  }
}

export default function BenchScene(props: Props) {
  const {
    platform,
    body,
    setup: nominal,
    playback,
    paint: colour,
    road,
    speedKmh,
    view,
    xray,
    motion,
  } = props

  const setup = useMemo(() => {
    const modal = staticModal(nominal)
    const atRest = (side: 'front' | 'rear') => ({
      ...nominal[side],
      dropMm: nominal[side].dropMm - modal[side].liftM * 1000,
    })
    return { ...nominal, front: atRest('front'), rear: atRest('rear') }
  }, [nominal])
  const paint = useCallback<Paint>(
    (ctx, width, height, frame, time) => {
      const wheelbase = platform.massAndDimensions.wheelbaseMm
      const rear = tyreSize(platform.tyres.referenceTyreSizeRear)
      const front = tyreSize(platform.tyres.referenceTyreSizeFront)
      // Room for the height board's labels, except on phones where the car needs all of it.
      const gutter = width > 620 ? 62 : 0
      const px = Math.min(
        (width - gutter - 24) / (body.lengthMm + 120),
        // Reserve the top of the board for the paint swatches on narrow screens.
        (height - 94 - (width < 620 ? 48 : 20)) / (body.heightMm + 330),
      )
      const rearX =
        (width + gutter) / 2 + ((body.rearOverhangMm - body.frontOverhangMm - wheelbase) / 2) * px
      const frontX = rearX + wheelbase * px
      const ground = height - Math.max(94, 330 * px)
      const travelM = road ? (speedKmh / 3.6) * time : 0
      const lift = (m: number) => m * 1000 * px * motion

      drawWall(ctx, width, ground, px, gutter ? 0 : body.heightMm + 60)
      if (view === 'road' && road) {
        const surface = drawRoad(ctx, { width, height }, road, frontX, ground, px, motion, travelM)
        // The car's shadow lies on the road, never on the wall behind it.
        ctx.save()
        ctx.clip(surface)
        ctx.fillStyle = 'rgb(0 0 0 / 0.35)'
        ctx.beginPath()
        const under = ground - (lift(frame.rear.ground) + lift(frame.front.ground)) / 2
        ctx.ellipse((rearX + frontX) / 2, under + 4, (body.lengthMm / 2) * px, 9, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      } else {
        const pit = ctx.createLinearGradient(0, ground, 0, height)
        pit.addColorStop(0, '#2b3431')
        pit.addColorStop(1, '#161c1a')
        ctx.fillStyle = pit
        ctx.fillRect(0, ground + 46 * px, width, height)
        ctx.fillStyle = '#98a39a'
        ctx.fillRect(0, ground + 46 * px, width, 3)
        drawPost(ctx, rearX, ground, lift(frame.rear.ground), height, px, SIDE_COLOR.rear)
        drawPost(ctx, frontX, ground, lift(frame.front.ground), height, px, SIDE_COLOR.front)
      }
      drawGeometry(ctx, rearX, frontX, height - 18, setup)

      // Ride-height drop is drawn at true scale; movement is multiplied by `motion`.
      const yRear = ground - lift(frame.rear.height) + setup.rear.dropMm * px
      const yFront = ground - lift(frame.front.height) + setup.front.dropMm * px
      const angle = Math.atan2(yFront - yRear, frontX - rearX)
      const inBody = (draw: () => void) => {
        ctx.save()
        ctx.translate(rearX, yRear)
        ctx.rotate(angle)
        ctx.scale(px, px)
        draw()
        ctx.restore()
      }
      const wheels = () => {
        for (const [x, side, tyre] of [
          [rearX, 'rear', rear],
          [frontX, 'front', front],
        ] as const) {
          ctx.save()
          ctx.translate(x, ground - lift(frame[side].height + frame[side].wheel) - tyre.radius * px)
          ctx.scale(px, px)
          drawWheel(
            ctx,
            body.wheel,
            {
              radius: tyre.radius,
              rim: tyre.rim,
              disc: side === 'front' ? body.wheel.discFrontMm : body.wheel.discRearMm,
              spin: view === 'road' ? (travelM * 1000) / tyre.radius : 0.3,
              caliperAngle: side === 'front' ? Math.PI : 0,
            },
            xray,
          )
          ctx.restore()
        }
      }

      if (!xray) inBody(() => drawUnderside(ctx, wheelbase, [rear.radius, front.radius]))
      wheels()
      if (xray) {
        // Exaggerate the internals with the body so struts and wheels stay joined up.
        const shown = {
          ...frame,
          front: { ...frame.front, wheel: frame.front.wheel * motion },
          rear: { ...frame.rear, wheel: frame.rear.wheel * motion },
        }
        inBody(() => drawInternals(ctx, wheelbase, setup, shown, [rear.radius, front.radius]))
      }
      inBody(() => drawBody(ctx, body, colour, xray))
    },
    [platform, body, setup, colour, road, speedKmh, view, xray, motion],
  )

  const ref = useCanvas(playback, paint)
  return (
    <canvas
      ref={ref}
      className="scene"
      role="img"
      aria-label={`${platform.displayName} in side view ${view === 'rig' ? 'on a two-post rig' : 'on the road'}, drawn to scale`}
    />
  )
}
