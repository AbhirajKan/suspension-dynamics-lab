import { useEffect, useRef, useState } from 'react'
import { roadAt } from '../physics/roadProfile'
import type { Frame } from '../physics/solver2dof'
import type { Road } from '../types'
import type { Setup } from '../state/setup'

type SimCanvas2DOFProps = {
  frames: Frame[]
  road: Road
  speedKmh: number
  setup: Setup
  playing: boolean
}

type Point = { x: number; y: number }
type AxleFrame = Frame['front']

const FRONT_COLOR = '#32e6ce'
const REAR_COLOR = '#ff9955'
const HEAVE_EXAGGERATION = 3.5

function lerp(a: number, b: number, amount: number): number {
  return a + (b - a) * amount
}

function interpolateAxle(a: AxleFrame, b: AxleFrame, amount: number): AxleFrame {
  return {
    ...a,
    height: lerp(a.height, b.height, amount),
    ground: lerp(a.ground, b.ground, amount),
    wheel: lerp(a.wheel, b.wheel, amount),
    stop: {
      ...a.stop,
      remainingMm: lerp(a.stop.remainingMm, b.stop.remainingMm, amount),
      zeta: lerp(a.stop.zeta, b.stop.zeta, amount),
      contact: amount < 0.5 ? a.stop.contact : b.stop.contact,
      kick: amount < 0.5 ? a.stop.kick : b.stop.kick,
      caution: amount < 0.5 ? a.stop.caution : b.stop.caution,
    },
  }
}

function sampleFrame(frames: Frame[], time: number): Frame {
  const first = frames[0]!
  const last = frames[frames.length - 1]!
  if (frames.length === 1 || time <= first.t) return first
  if (time >= last.t) return last

  let low = 0
  let high = frames.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (frames[middle]!.t <= time) low = middle
    else high = middle
  }

  const a = frames[low]!
  const b = frames[high]!
  const span = b.t - a.t
  const amount = span > 0 ? (time - a.t) / span : 0
  return {
    ...a,
    t: time,
    z: lerp(a.z, b.z, amount),
    pitch: lerp(a.pitch, b.pitch, amount),
    front: interpolateAxle(a.front, b.front, amount),
    rear: interpolateAxle(a.rear, b.rear, amount),
  }
}

function carMetrics(width: number) {
  const length = Math.min(width * 0.74, 640)
  return {
    length,
    radius: length * 0.073,
    wheelbase: length * 0.584,
    centerX: width * 0.49,
  }
}

function drawBackground(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const background = ctx.createLinearGradient(0, 0, 0, height)
  background.addColorStop(0, '#101720')
  background.addColorStop(0.58, '#0d151f')
  background.addColorStop(1, '#080e15')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)

  ctx.save()
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.045)'
  ctx.lineWidth = 1
  const grid = Math.max(28, width / 18)
  for (let x = 0; x < width; x += grid) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, height)
    ctx.stroke()
  }
  for (let y = 0; y < height; y += grid) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
    ctx.stroke()
  }
  ctx.restore()
}

function roadYAt(
  road: Road,
  centerX: number,
  pxPerMetre: number,
  roadBaseY: number,
  travelM: number,
  screenX: number,
): number {
  const height = roadAt(road, travelM + (screenX - centerX) / pxPerMetre).height
  return roadBaseY - height * pxPerMetre * HEAVE_EXAGGERATION
}

function traceRoadFill(ctx: CanvasRenderingContext2D, points: Point[], height: number) {
  ctx.beginPath()
  ctx.moveTo(points[0]!.x, height)
  for (const point of points) ctx.lineTo(point.x, point.y)
  ctx.lineTo(points[points.length - 1]!.x, height)
  ctx.closePath()
}

function drawRoad(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  road: Road,
  centerX: number,
  pxPerMetre: number,
  roadBaseY: number,
  travelM: number,
) {
  const step = Math.max(4, width / 180)
  const points: Point[] = []
  for (let x = -step; x <= width + step; x += step) {
    points.push({
      x,
      y: roadYAt(road, centerX, pxPerMetre, roadBaseY, travelM, x),
    })
  }

  ctx.save()
  traceRoadFill(ctx, points, height)
  const roadFill = ctx.createLinearGradient(0, roadBaseY - 20, 0, height)
  roadFill.addColorStop(0, '#273442')
  roadFill.addColorStop(0.25, '#172431')
  roadFill.addColorStop(1, '#0b121b')
  ctx.fillStyle = roadFill
  ctx.fill()
  ctx.clip()

  const spacing = pxPerMetre * 2
  const origin = centerX - travelM * pxPerMetre
  const offset = (((origin % spacing) + spacing) % spacing) - spacing
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)'
  ctx.lineWidth = 1
  for (let x = offset; x < width + spacing; x += spacing) {
    const y = roadYAt(road, centerX, pxPerMetre, roadBaseY, travelM, x)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x, height)
    ctx.stroke()
  }
  for (let y = roadBaseY + 18; y < height; y += 28) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
    ctx.stroke()
  }
  ctx.restore()

  ctx.save()
  ctx.beginPath()
  ctx.moveTo(points[0]!.x, points[0]!.y)
  for (const point of points) ctx.lineTo(point.x, point.y)
  ctx.strokeStyle = '#718096'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.strokeStyle = 'rgba(50, 230, 206, 0.22)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
}

// The body is drawn in a 500-unit side elevation, centred between the axles.
function drawBody(ctx: CanvasRenderingContext2D, length: number) {
  ctx.save()
  ctx.scale(length / 500, length / 500)
  const paint = (path: string, fill: string | CanvasGradient, stroke?: string, width = 1) => {
    const shape = new Path2D(path)
    ctx.fillStyle = fill
    ctx.fill(shape)
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = width
      ctx.stroke(shape)
    }
  }
  const seam = (path: string, color = '#35465a', width = 0.9) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(new Path2D(path))
  }
  const gradient = (top: number, bottom: number, colors: string[]) => {
    const g = ctx.createLinearGradient(0, top, 0, bottom)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    return g
  }
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const x of [-146, 146]) {
    ctx.beginPath()
    ctx.arc(x, 0, 43, Math.PI - 0.42, Math.PI * 2 + 0.42)
    ctx.fillStyle = '#050b12'
    ctx.fill()
  }
  const silver = gradient(-94, 20, [
    '#fafcff',
    '#c2cedc',
    '#a3b1c6',
    '#e5edf4',
    '#899cb0',
    '#44566a',
    '#a3b4c6',
  ])
  paint(
    'M-246 -14 L-241 -24 L-241 -41 L-245 -49 Q-243 -56 -238 -55 L-216 -51 L-170 -57 C-133 -65 -108 -90 -61 -94 Q-12 -99 20 -93 C55 -86 95 -57 113 -53 L181 -45 Q216 -41 237 -28 L244 -16 L247 5 L243 17 L190 20 C190 -17 181 -43 146 -43 C112 -43 101 -17 103 20 L-103 20 C-103 -21 -116 -43 -146 -43 C-178 -43 -191 -16 -190 17 L-232 12 Q-246 8 -246 -14Z',
    silver,
    '#ccdbe8',
    1.2,
  )
  paint(
    'M-156 -57 Q-105 -84 -62 -90 Q-17 -95 18 -89 C41 -85 83 -61 98 -50 L-97 -51 Z',
    gradient(-92, -50, ['#345366', '#142c3e', '#071521']),
    '#18283b',
    3,
  )
  paint('M-75 -88 L-55 -91 L-65 -52 L-85 -52Z', '#0d1825')
  paint('M-3 -90 L19 -88 L-21 -52 L-45 -52Z', '#ffffff0d')
  seam('M-129 -64 Q-68 -95 16 -89 Q49 -80 92 -52', '#9db6c6')
  seam('M-224 -45 Q-175 -55 -72 -44 L127 -46 L190 -39', '#f8fafc', 1.7)
  seam('M-70 -49 L-91 -7 Q-95 11 -79 12 L74 12 Q90 -1 88 -45', '#445971')
  paint('M-96 14 L-60 9 L89 3 L98 13 L88 16Z', '#33485d')
  paint('M-103 16 L101 16 L104 22 L-106 22Z', '#112231', '#728698')
  paint('M-54 -40 h17 l-3 4 h-17Z', '#536579', '#d2e1ee')
  paint('M73 -48 L68 -58 Q69 -62 81 -60 Q91 -59 92 -53 L82 -50 L81 -46Z', '#32495b', '#b4c0cc')
  seam('M72 -57 Q80 -60 89 -54', '#effaff', 2)
  paint('M-245 -50 L-247 -57 L-217 -52 L-212 -49Z', '#28394b')
  paint('M-244 -17 L-230 -14 L-222 -5 L-198 5 L-193 17 L-233 13 L-243 6Z', '#122131')
  seam('M-241 -7 L-220 -2 L-205 7', '#52667e', 2)
  paint('M239 -17 L245 -12 L247 4 L243 17 L192 20 L198 12 L225 7 L214 -10 L228 -7Z', '#11202e')
  seam('M245 12 L250 16 L243 19 L191 21', '#617389', 2)
  paint('M97 -21 L90 -17 L85 -4 L95 -8Z', '#1b3244')
  paint('M192 -34 L230 -31 L239 -20 L214 -22Z', '#263e50')
  ctx.shadowBlur = 9
  ctx.shadowColor = '#77edff'
  seam('M199 -32 L212 -26 L235 -24', '#c7fbff', 3)
  ctx.shadowColor = '#ff4b49'
  paint('M-241 -42 L-200 -41 L-211 -32 L-240 -34Z', '#852127')
  seam('M-239 -40 L-206 -39 L-214 -35 L-237 -36', '#ff625b', 2)
  ctx.restore()
}

function transformPoint(center: Point, angle: number, x: number, y: number): Point {
  const cosine = Math.cos(angle)
  const sine = Math.sin(angle)
  return {
    x: center.x + x * cosine - y * sine,
    y: center.y + x * sine + y * cosine,
  }
}

function drawSpring(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  color: string,
  contact: boolean,
  radius: number,
) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.max(1, Math.hypot(dx, dy))
  const normalX = -dy / length
  const normalY = dx / length
  const amplitude = Math.max(2, radius * 0.13)
  const coils = 7

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.shadowColor = color
  ctx.shadowBlur = contact ? radius * 0.5 : radius * 0.2
  ctx.strokeStyle = color
  ctx.globalAlpha = contact ? 0.95 : 0.62
  ctx.lineWidth = Math.max(1.5, radius * 0.055)
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  for (let index = 1; index < coils * 2; index += 1) {
    const amount = index / (coils * 2)
    const side = index % 2 === 0 ? -1 : 1
    ctx.lineTo(
      from.x + dx * amount + normalX * amplitude * side,
      from.y + dy * amount + normalY * amplitude * side,
    )
  }
  ctx.lineTo(to.x, to.y)
  ctx.stroke()

  if (contact) {
    ctx.globalAlpha = 0.28
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(to.x, to.y, radius * 0.22, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 0.9
    ctx.beginPath()
    ctx.arc(to.x, to.y, radius * 0.09, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawWheel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  spin: number,
  accent: string,
) {
  ctx.save()
  ctx.translate(x, y)

  ctx.fillStyle = '#02070b'
  ctx.strokeStyle = '#334155'
  ctx.lineWidth = Math.max(2, radius * 0.08)
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  ctx.save()
  ctx.rotate(spin)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'
  ctx.lineWidth = Math.max(1, radius * 0.035)
  for (let index = 0; index < 24; index += 1) {
    ctx.rotate((Math.PI * 2) / 24)
    ctx.beginPath()
    ctx.moveTo(radius * 0.88, 0)
    ctx.lineTo(radius * 0.99, 0)
    ctx.stroke()
  }
  ctx.restore()

  ctx.fillStyle = '#334155'
  ctx.strokeStyle = '#64748b'
  ctx.lineWidth = Math.max(1, radius * 0.035)
  ctx.beginPath()
  ctx.arc(0, 0, radius * 0.64, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()

  ctx.save()
  ctx.rotate(-1.2)
  ctx.fillStyle = accent
  ctx.globalAlpha = 0.85
  ctx.fillRect(-radius * 0.12, -radius * 0.65, radius * 0.24, radius * 0.28)
  ctx.restore()

  const rim = ctx.createRadialGradient(-radius * 0.2, -radius * 0.25, radius * 0.05, 0, 0, radius * 0.7)
  rim.addColorStop(0, '#131c29')
  rim.addColorStop(0.45, '#233243')
  rim.addColorStop(1, '#08151e')
  ctx.fillStyle = rim
  ctx.beginPath()
  ctx.arc(0, 0, radius * 0.7, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.rotate(spin)
  ctx.fillStyle = '#75899d'
  ctx.strokeStyle = '#a6b8c9'
  ctx.lineWidth = Math.max(0.7, radius * 0.018)
  for (let index = 0; index < 10; index += 1) {
    ctx.rotate((Math.PI * 2) / 10)
    ctx.beginPath()
    ctx.moveTo(radius * 0.1, -radius * 0.045)
    ctx.lineTo(radius * 0.59, -radius * 0.046)
    ctx.lineTo(radius * 0.64, 0)
    ctx.lineTo(radius * 0.59, radius * 0.046)
    ctx.lineTo(radius * 0.1, radius * 0.045)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()

  ctx.strokeStyle = '#95a5b6'
  ctx.lineWidth = radius * 0.045
  ctx.beginPath()
  ctx.arc(0, 0, radius * 0.7, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#1e293b'
  ctx.strokeStyle = '#e2e8f0'
  ctx.lineWidth = Math.max(1, radius * 0.025)
  ctx.beginPath()
  ctx.arc(0, 0, radius * 0.16, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = accent
  ctx.beginPath()
  ctx.arc(0, 0, radius * 0.055, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
  ctx.lineWidth = Math.max(1, radius * 0.025)
  ctx.beginPath()
  ctx.arc(0, 0, radius * 0.82, Math.PI * 1.08, Math.PI * 1.52)
  ctx.stroke()
  ctx.restore()
}

function drawCar(
  ctx: CanvasRenderingContext2D,
  width: number,
  frame: Frame,
  setup: Setup,
  travelM: number,
  roadBaseY: number,
  pxPerMetre: number,
) {
  const { length, radius, wheelbase, centerX } = carMetrics(width)
  const rearX = centerX - wheelbase / 2
  const frontX = centerX + wheelbase / 2
  // All vertical displacements share one scale. The body rotates about the
  // axle midpoint, whose height differs from CG heave on asymmetric setups.
  const scale = pxPerMetre * HEAVE_EXAGGERATION
  const frontGroundY = roadBaseY - frame.front.ground * scale
  const rearGroundY = roadBaseY - frame.rear.ground * scale
  const frontWheelY = frontGroundY - radius
  const rearWheelY = rearGroundY - radius
  const bodyCenter = {
    x: centerX,
    y: roadBaseY - radius - ((frame.front.height + frame.rear.height) * scale) / 2,
  }
  const bodyAngle = Math.atan2((frame.rear.height - frame.front.height) * scale, wheelbase)

  ctx.save()
  ctx.globalAlpha = 0.32
  ctx.fillStyle = '#000000'
  ctx.beginPath()
  ctx.ellipse(centerX, roadBaseY + radius * 0.12, length * 0.47, radius * 0.28, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.translate(bodyCenter.x, bodyCenter.y)
  ctx.rotate(bodyAngle)
  drawBody(ctx, length)
  ctx.restore()

  const frontMount = transformPoint(
    bodyCenter,
    bodyAngle,
    wheelbase / 2 + (setup.front.springMR - 0.8) * radius * 1.2,
    -radius * 1.12,
  )
  const rearMount = transformPoint(
    bodyCenter,
    bodyAngle,
    -wheelbase / 2 + (setup.rear.springMR - 0.8) * radius * 1.2,
    -radius * 1.12,
  )
  drawSpring(ctx, { x: rearX, y: rearWheelY }, rearMount, REAR_COLOR, frame.rear.stop.contact, radius)
  drawSpring(
    ctx,
    { x: frontX, y: frontWheelY },
    frontMount,
    FRONT_COLOR,
    frame.front.stop.contact,
    radius,
  )

  for (const [x, y, color, stop] of [
    [rearX, rearWheelY, REAR_COLOR, frame.rear.stop],
    [frontX, frontWheelY, FRONT_COLOR, frame.front.stop],
  ] as const) {
    ctx.save()
    ctx.strokeStyle = stop.kick && stop.contact ? '#ff5544' : color
    ctx.shadowColor = ctx.strokeStyle
    ctx.shadowBlur = stop.contact ? 16 : 4
    ctx.globalAlpha = stop.contact ? 1 : 0.65
    ctx.lineWidth = stop.contact ? 4 : 2
    ctx.beginPath()
    ctx.arc(x, y, radius * 1.11, Math.PI * 1.08, Math.PI * 1.92)
    ctx.stroke()
    ctx.restore()
  }
  const spin = (travelM * pxPerMetre) / Math.max(1, radius)
  drawWheel(ctx, rearX, rearWheelY, radius, spin, REAR_COLOR)
  drawWheel(ctx, frontX, frontWheelY, radius, spin, FRONT_COLOR)

  ctx.save()
  ctx.fillStyle = 'rgba(226, 232, 240, 0.55)'
  ctx.font = `${Math.max(9, radius * 0.22)}px ui-monospace, SFMono-Regular, Menlo, monospace`
  ctx.textAlign = 'center'
  ctx.fillText('F', frontX, frontGroundY + radius * 0.32)
  ctx.fillText('R', rearX, rearGroundY + radius * 0.32)
  ctx.restore()
}

function drawScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: Frame | null,
  road: Road,
  setup: Setup,
  travelM: number,
) {
  drawBackground(ctx, width, height)
  const metrics = carMetrics(width)
  const pxPerMetre = metrics.wheelbase / (setup.baseMm / 1000)
  const roadBaseY = height * 0.73
  drawRoad(
    ctx,
    width,
    height,
    road,
    metrics.centerX + metrics.wheelbase / 2,
    pxPerMetre,
    roadBaseY,
    travelM,
  )
  if (frame) {
    drawCar(ctx, width, frame, setup, travelM, roadBaseY, pxPerMetre)
  }
}

function AxleReadout({
  label,
  color,
  axle,
}: {
  label: string
  color: string
  axle?: Frame['front'] | Frame['rear']
}) {
  const stop = axle?.stop
  const status = stop?.contact ? 'CONTACT' : stop ? 'FREE' : 'WAIT'
  const warning = stop?.contact && stop.kick ? 'KICK' : stop?.caution ? 'CAUTION' : null
  return (
    <div className="min-w-[116px] rounded-md border border-slate-700/70 bg-[#101720]/90 px-2 py-1.5 shadow-lg shadow-black/20 backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2 font-mono text-[9px] tracking-widest">
        <span style={{ color }}>{label}</span>
        <span className={stop?.contact ? 'text-orange-300' : 'text-slate-500'}>{status}</span>
      </div>
      <div className="mt-1 flex items-end justify-between gap-2 font-mono text-[10px] text-slate-200">
        <span>
          {stop ? stop.remainingMm.toFixed(1) : '—'} <span className="text-slate-500">mm</span>
        </span>
        <span>ζ {stop ? stop.zeta.toFixed(3) : '—'}</span>
      </div>
      {warning && (
        <div className="mt-1 font-mono text-[8px] tracking-widest text-orange-300">{warning}</div>
      )}
    </div>
  )
}

export default function SimCanvas2DOF({ frames, road, speedKmh, setup, playing }: SimCanvas2DOFProps) {
  const position = useRef({ road, distance: 0 })
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [displayFrame, setDisplayFrame] = useState<Frame | null>(null)

  useEffect(() => {
    setDisplayFrame(frames[0] ?? null)
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animationFrame = 0
    let lastTimestamp: number | null = null
    let viewWidth = 1
    let viewHeight = 1
    const firstTime = frames[0]?.t ?? 0
    const lastTime = frames[frames.length - 1]?.t ?? firstTime
    const duration = Math.max(0.002, lastTime - firstTime)
    const speed = Math.max(0.01, speedKmh / 3.6)
    if (position.current.road !== road) position.current = { road, distance: 0 }
    let simTime = (position.current.distance / speed) % duration

    const render = (timestamp: number, advance: boolean) => {
      if (advance && lastTimestamp !== null) {
        const delta = Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000))
        simTime += delta
        if (simTime > lastTime) simTime = firstTime + ((simTime - firstTime) % duration)
        position.current.distance = simTime * speed
      }
      lastTimestamp = timestamp
      const frame = frames.length > 0 ? sampleFrame(frames, simTime) : null
      drawScene(ctx, viewWidth, viewHeight, frame, road, setup, position.current.distance)
      setDisplayFrame(frame)
    }

    const tick = (timestamp: number) => {
      render(timestamp, true)
      if (playing && frames.length > 0) {
        animationFrame = window.requestAnimationFrame(tick)
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const dpr = window.devicePixelRatio || 1
      viewWidth = Math.max(1, rect.width)
      viewHeight = Math.max(1, rect.height)
      const pixelWidth = Math.max(1, Math.round(viewWidth * dpr))
      const pixelHeight = Math.max(1, Math.round(viewHeight * dpr))
      if (canvas.width !== pixelWidth) canvas.width = pixelWidth
      if (canvas.height !== pixelHeight) canvas.height = pixelHeight
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      render(performance.now(), false)
    }

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
    observer?.observe(canvas)
    window.addEventListener('resize', resize)
    resize()
    if (playing && frames.length > 0) animationFrame = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(animationFrame)
      observer?.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [frames, road, speedKmh, setup, playing])

  const frontStop = displayFrame?.front.stop
  const rearStop = displayFrame?.rear.stop
  const hasKick = Boolean((frontStop?.contact && frontStop.kick) || (rearStop?.contact && rearStop.kick))
  const hasCaution = Boolean(frontStop?.caution || rearStop?.caution)

  return (
    <div className="relative isolate overflow-hidden rounded-xl border border-slate-700/70 bg-[#101720] text-white shadow-2xl shadow-black/30">
      <canvas
        ref={canvasRef}
        className="block h-[340px] w-full sm:h-[380px]"
        role="img"
        aria-label="Animated right-facing silver coupe and 2-DOF road telemetry"
      />
      <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2 rounded-md border border-slate-700/70 bg-[#101720]/90 px-2 py-1.5 font-mono text-[9px] tracking-widest text-slate-300 shadow-lg shadow-black/20 backdrop-blur-sm">
          <span className={`h-1.5 w-1.5 rounded-full ${playing ? 'bg-teal-300' : 'bg-slate-500'}`} />
          <span>2-DOF</span>
          <span className="text-slate-600">/</span>
          <span>{playing ? 'LIVE' : 'PAUSED'}</span>
          <span className="text-slate-600">/</span>
          <span>{speedKmh.toFixed(0)} km/h</span>
        </div>
        <div className="flex gap-2">
          <AxleReadout label="FRONT" color={FRONT_COLOR} axle={displayFrame?.front} />
          <AxleReadout label="REAR" color={REAR_COLOR} axle={displayFrame?.rear} />
        </div>
      </div>
      {(hasKick || hasCaution) && (
        <div
          className={`pointer-events-none absolute inset-x-3 bottom-3 z-10 mx-auto w-fit rounded-md border px-3 py-1.5 text-center font-mono text-[9px] tracking-widest shadow-lg shadow-black/30 backdrop-blur-sm ${
            hasKick
              ? 'border-orange-400/60 bg-[#2a1b16]/95 text-orange-200'
              : 'border-amber-400/50 bg-[#282317]/95 text-amber-200'
          }`}
          aria-live="polite"
        >
          {hasKick ? 'BUMP-STOP KICK / DAMPING-RATIO COLLAPSE' : 'DAMPING-RATIO CAUTION'}
        </div>
      )}
    </div>
  )
}
