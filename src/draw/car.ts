import type { Body } from '../types'
import { tint } from '../lib/theme'

type Ctx = CanvasRenderingContext2D
type Role = Body['layers'][number]['role']

type Box = { x0: number; x1: number; y0: number; y1: number }
type Layer = { role: Role; path: Path2D; box: Box }
type Shape = { outline: Path2D; layers: Layer[] }
const shapes = new WeakMap<Body, Shape>()

/** Bounds of the path's points. The traced paths are absolute, so x and y simply alternate. */
function boxOf(d: string): Box {
  const n = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
  const xs = n.filter((_, i) => i % 2 === 0)
  const ys = n.filter((_, i) => i % 2 === 1)
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
}

function shapeOf(body: Body): Shape {
  let shape = shapes.get(body)
  if (!shape) {
    shape = {
      outline: new Path2D(body.outline),
      layers: body.layers.map(({ role, d }) => ({ role, path: new Path2D(d), box: boxOf(d) })),
    }
    shapes.set(body, shape)
  }
  return shape
}

function vertical(ctx: Ctx, stops: [number, string][]): CanvasGradient {
  const top = stops[0]![0]
  const bottom = stops[stops.length - 1]![0]
  const g = ctx.createLinearGradient(0, top, 0, bottom)
  for (const [y, color] of stops) g.addColorStop((y - top) / (bottom - top), color)
  return g
}

const STROKES: Partial<Record<Role, [string, number]>> = {
  seam: ['rgb(0 0 0 / 0.55)', 5],
  crease: ['rgb(255 255 255 / 0.38)', 6],
}

const FLAT: Partial<Record<Role, string>> = {
  black: '#12171a',
  chrome: '#b9c0c1',
  sill: 'rgb(0 0 0 / 0.42)',
  trim: '#14191b',
  grille: '#14191b',
  reflector: '#9d1f22',
  lampRear: '#4b0d11',
  lampGlow: '#e63a30',
  lampClear: '#d9dfde',
  lampFront: '#1c2529',
  lampGlow2: '#eef7fa',
  marker: '#e9e7dc',
  fog: '#e2eaec',
  handleSlot: 'rgb(0 0 0 / 0.5)',
  badge: '#e3e6e5',
  mirrorShade: 'rgb(0 0 0 / 0.62)',
  spoilerShade: 'rgb(0 0 0 / 0.42)',
}

/** Parts that stand proud of the body, so they are not clipped to its outline. */
const PROUD = new Set<Role>(['spoiler', 'spoilerShade', 'mirror', 'mirrorShade'])

/** Highlights and shadows on the paint, faded out so the panels read as curved metal. */
function drawTone(ctx: Ctx, body: Body, { role, path, box }: Layer) {
  const { x0, x1, y0, y1 } = box
  const w = x1 - x0
  const h = y1 - y0
  if (role === 'shade') {
    ctx.fillStyle = vertical(ctx, [
      [y0, 'rgb(0 0 0 / 0.04)'],
      [y1, 'rgb(0 0 0 / 0.3)'],
    ])
    ctx.fill(path)
    return
  }
  if (role === 'flare') {
    // Rolled arch lip: a crescent that is widest over the wheel and closes up behind the sill.
    const wheelbase = body.lengthMm - body.frontOverhangMm - body.rearOverhangMm
    const x = (x0 + x1) / 2 < wheelbase / 2 ? 0 : wheelbase
    const hub = -335
    const g = ctx.createRadialGradient(x, hub, 335, x, hub - 42, 379)
    g.addColorStop(0, 'rgb(255 255 255 / 0.3)')
    g.addColorStop(1, 'rgb(255 255 255 / 0)')
    ctx.fillStyle = g
    ctx.fillRect(x - 480, hub - 480, 960, 480)
    return
  }
  // Long highlights hang from the crease above them; short ones sit in the middle of the panel.
  const long = w > h * 5
  ctx.save()
  ctx.clip(path)
  ctx.translate((x0 + x1) / 2, long ? y0 : (y0 + y1) / 2)
  ctx.scale(w / 2, long ? h : h / 2)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, `rgb(255 255 255 / ${long ? 0.26 : 0.1})`)
  g.addColorStop(1, 'rgb(255 255 255 / 0)')
  ctx.fillStyle = g
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

/** Draws the body in its own millimetre space: rear axle at x = 0, ground at y = 0. */
export function drawBody(ctx: Ctx, body: Body, paint: string, xray: boolean) {
  const { outline, layers } = shapeOf(body)
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'

  if (xray) {
    ctx.fillStyle = paint
    ctx.globalAlpha = 0.16
    ctx.fill(outline)
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#18211d'
    ctx.lineWidth = 9
    ctx.stroke(outline)
    ctx.lineWidth = 4.5
    ctx.globalAlpha = 0.5
    for (const { role, path } of layers) {
      if (role === 'light' || role === 'flare' || role === 'shade' || role === 'sill') continue
      ctx.stroke(path)
    }
    ctx.restore()
    return
  }

  ctx.fillStyle = vertical(ctx, [
    [-1400, tint(paint, 0.34)],
    [-1060, tint(paint, 0.12)],
    [-930, tint(paint, 0.3)],
    [-790, paint],
    [-540, tint(paint, -0.13)],
    [-300, tint(paint, -0.34)],
    [-130, tint(paint, -0.5)],
  ])
  ctx.fill(outline)

  ctx.save()
  ctx.clip(outline)
  for (const layer of layers) if (!PROUD.has(layer.role)) drawLayer(ctx, body, layer, paint)
  ctx.restore()
  for (const layer of layers) if (PROUD.has(layer.role)) drawLayer(ctx, body, layer, paint)
  ctx.strokeStyle = tint(paint, -0.62)
  ctx.lineWidth = 5
  ctx.stroke(outline)
  ctx.restore()
}

function drawLayer(ctx: Ctx, body: Body, layer: Layer, paint: string) {
  const { role, path } = layer
  if (role === 'light' || role === 'flare' || role === 'shade') return drawTone(ctx, body, layer)
  const stroke = STROKES[role]
  if (stroke) {
    ctx.strokeStyle = stroke[0]
    ctx.lineWidth = stroke[1]
    ctx.stroke(path)
    return
  }
  if (role === 'glass' || role === 'glassBand') {
    ctx.fillStyle = vertical(ctx, [
      [-1380, role === 'glass' ? '#7d979f' : '#3b4c53'],
      [-1120, role === 'glass' ? '#4d656e' : '#26343a'],
      [-900, '#1d2a30'],
    ])
    ctx.fill(path)
    if (role === 'glass') {
      ctx.save()
      ctx.clip(path)
      ctx.fillStyle = 'rgb(255 255 255 / 0.13)'
      for (const x of [560, 1180, 1330]) {
        ctx.beginPath()
        ctx.moveTo(x, -850)
        ctx.lineTo(x + 330, -1420)
        ctx.lineTo(x + (x === 1180 ? 420 : 520), -1420)
        ctx.lineTo(x + (x === 1180 ? 90 : 190), -850)
        ctx.fill()
      }
      ctx.restore()
    }
    return
  }
  if (role === 'roof') {
    ctx.fillStyle =
      body.roofFinish === 'carbon'
        ? vertical(ctx, [
            [-1410, '#4a5356'],
            [-1340, '#1c2123'],
            [-1200, '#15191b'],
          ])
        : tint(paint, 0.2)
    ctx.fill(path)
    return
  }
  if (role === 'handle' || role === 'mirror' || role === 'spoiler') {
    ctx.fillStyle = tint(paint, role === 'handle' ? 0.16 : 0.24)
    ctx.fill(path)
    ctx.strokeStyle = tint(paint, -0.55)
    ctx.lineWidth = 4
    ctx.stroke(path)
    return
  }
  ctx.fillStyle = FLAT[role] ?? '#14191b'
  ctx.fill(path)
}

/** Dark arch liners and floor, drawn behind the wheels in body space. */
export function drawUnderside(ctx: Ctx, wheelbase: number, radii: [number, number]) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(-900, -1000, wheelbase + 1800, 1000 - 175)
  ctx.clip()
  ctx.fillStyle = '#0c1012'
  for (const [x, r] of [
    [0, radii[0]],
    [wheelbase, radii[1]],
  ] as const) {
    ctx.beginPath()
    ctx.arc(x, -r - 10, r + 95, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillRect(0, -330, wheelbase, 160)
  ctx.restore()
}

export type WheelSpec = { radius: number; rim: number; disc: number; spin: number; caliperAngle: number }

/** Parses "275/35R19" into the free radius and rim radius in millimetres. */
export function tyreSize(size: string): { radius: number; rim: number } {
  const match = /^(\d+)\/(\d+)R(\d+)$/.exec(size)
  if (!match) throw new Error(`Unreadable tyre size: ${size}`)
  const [width, aspect, rimInch] = match.slice(1).map(Number) as [number, number, number]
  const rim = (rimInch * 25.4) / 2
  return { rim, radius: rim + (width * aspect) / 100 }
}

function spoke(ctx: Ctx, from: [number, number], to: [number, number], base: number, tip: number) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const l = Math.hypot(dx, dy)
  const nx = -dy / l
  const ny = dx / l
  ctx.beginPath()
  ctx.moveTo(from[0] + nx * base, from[1] + ny * base)
  ctx.lineTo(to[0] + nx * tip, to[1] + ny * tip)
  ctx.lineTo(to[0] - nx * tip, to[1] - ny * tip)
  ctx.lineTo(from[0] - nx * base, from[1] - ny * base)
  ctx.closePath()
  ctx.fill()
}

/** Draws one wheel centred on the origin, in millimetres. */
export function drawWheel(ctx: Ctx, wheel: Body['wheel'], spec: WheelSpec, xray: boolean) {
  const { radius, rim, disc, spin } = spec
  ctx.save()
  if (xray) {
    ctx.strokeStyle = '#18211d'
    ctx.fillStyle = 'rgb(246 247 243 / 0.35)'
    ctx.lineWidth = 9
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.lineWidth = 4.5
    ctx.globalAlpha = 0.55
    ctx.beginPath()
    ctx.arc(0, 0, rim, 0, Math.PI * 2)
    ctx.moveTo(disc / 2, 0)
    ctx.arc(0, 0, disc / 2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.rotate(spin)
    ctx.beginPath()
    ctx.moveTo(rim, 0)
    ctx.lineTo(radius, 0)
    ctx.stroke()
    ctx.restore()
    return
  }

  const rubber = ctx.createRadialGradient(0, 0, rim, 0, 0, radius)
  rubber.addColorStop(0, '#15191b')
  rubber.addColorStop(0.55, '#2b3032')
  rubber.addColorStop(1, '#101314')
  ctx.fillStyle = rubber
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#0b0e10'
  ctx.beginPath()
  ctx.arc(0, 0, rim, 0, Math.PI * 2)
  ctx.fill()

  // Brake disc and caliper stay with the upright.
  ctx.fillStyle = '#6f7779'
  ctx.beginPath()
  ctx.arc(0, 0, disc / 2, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#4a5153'
  ctx.beginPath()
  ctx.arc(0, 0, disc / 3.4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = wheel.caliper
  ctx.beginPath()
  ctx.arc(0, 0, disc / 2 + 12, spec.caliperAngle - 0.42, spec.caliperAngle + 0.42)
  ctx.arc(0, 0, disc / 2 - 52, spec.caliperAngle + 0.42, spec.caliperAngle - 0.42, true)
  ctx.closePath()
  ctx.fill()

  ctx.save()
  ctx.rotate(spin)
  const step = (Math.PI * 2) / wheel.pairs
  for (let i = 0; i < wheel.pairs; i += 1) {
    ctx.save()
    ctx.rotate(i * step)
    if (wheel.design === 'v-pair') {
      // Each pair leaves the hub together and splays to the rim, with a shorter inner branch.
      ctx.fillStyle = wheel.finish
      for (const s of [-1, 1]) spoke(ctx, [38, s * 12], [rim - 6, s * 62], 17, 12)
      for (const s of [-1, 1]) spoke(ctx, [96, s * 26], [rim - 6, s * 124], 10, 9)
      ctx.fillStyle = wheel.face
      for (const s of [-1, 1]) spoke(ctx, [46, s * 12 - 3], [rim - 10, s * 62 - 3], 5, 4)
    } else {
      ctx.fillStyle = wheel.finish
      ctx.save()
      ctx.rotate(step / 2)
      spoke(ctx, [50, 0], [rim - 8, 0], 8, 7)
      ctx.restore()
      for (const s of [-1, 1]) spoke(ctx, [36, s * 13], [rim - 6, s * 27], 13, 14)
      ctx.fillStyle = wheel.face
      for (const s of [-1, 1]) spoke(ctx, [40, s * 13], [rim - 8, s * 27], 8, 9)
    }
    ctx.restore()
  }
  ctx.fillStyle = wheel.finish
  ctx.beginPath()
  ctx.arc(0, 0, 52, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#0d1012'
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath()
    ctx.arc(Math.cos((i + 0.5) * 1.2566) * 40, Math.sin((i + 0.5) * 1.2566) * 40, 6, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = '#d7dbda'
  ctx.beginPath()
  ctx.arc(0, 0, 21, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  ctx.strokeStyle = wheel.design === 'v-pair' ? '#4a5055' : wheel.face
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.arc(0, 0, rim - 4, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgb(255 255 255 / 0.2)'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(0, 0, radius - 28, Math.PI * 1.1, Math.PI * 1.6)
  ctx.stroke()
  ctx.restore()
}
