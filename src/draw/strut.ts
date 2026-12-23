import { COLORS, tint } from '../lib/theme'
import type { Axle } from '../state/setup'

type Ctx = CanvasRenderingContext2D

/** Wire diameter (mm) that looks right for the rate; illustrative, not a spring design. */
const wire = (rate: number) => Math.min(19, 7.5 + Math.sqrt(rate) * 0.62)

export function drawCoils(
  ctx: Ctx,
  x: number,
  top: number,
  bottom: number,
  outer: number,
  rate: number,
  color: string,
  between?: () => void,
) {
  const d = wire(rate)
  const r = (outer - d) / 2
  const coils = 6
  const pitch = (bottom - top - d) / coils
  ctx.save()
  ctx.lineCap = 'round'
  const y0 = top + d / 2
  // Far side of each coil, then whatever sits inside the spring, then the near side.
  ctx.strokeStyle = tint(color, -0.45)
  ctx.lineWidth = d * 0.86
  for (let i = 0; i < coils; i += 1) {
    ctx.beginPath()
    ctx.moveTo(x + r, y0 + pitch * (i + 0.5))
    ctx.lineTo(x - r, y0 + pitch * (i + 1))
    ctx.stroke()
  }
  between?.()
  for (let i = 0; i <= coils; i += 1) {
    const from = y0 + pitch * i
    const to = i === coils ? from : from + pitch * 0.5
    ctx.strokeStyle = color
    ctx.lineWidth = d
    ctx.beginPath()
    ctx.moveTo(x - r, from)
    ctx.lineTo(x + r, to)
    ctx.stroke()
    ctx.strokeStyle = tint(color, 0.45)
    ctx.lineWidth = d * 0.22
    ctx.beginPath()
    ctx.moveTo(x - r + 2, from - d * 0.2)
    ctx.lineTo(x + r - 2, to - d * 0.2)
    ctx.stroke()
  }
  ctx.restore()
}

export type StrutState = {
  axle: Axle
  full: boolean
  divorced: boolean
  color: string
  /** Shaft travel from static height (mm, bump positive). */
  shaftMm: number
  /** Free shaft travel before the stop touches, at static height (mm). */
  freeMm: number
  /** Most shaft travel used anywhere in this test (mm). */
  peakMm: number
  kick: boolean
}

function plate(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, r = 3) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.roundRect(x - w / 2, y, w, h, r)
  ctx.fill()
}

function metal(ctx: Ctx, x: number, w: number, dark: string, light: string): CanvasGradient {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
  g.addColorStop(0, dark)
  g.addColorStop(0.32, light)
  g.addColorStop(0.6, dark)
  g.addColorStop(1, tint('#2a3134', -0.3))
  return g
}

/**
 * True-scale cutaway of one damper in millimetres: top mount, packers, bump stop, shaft and body.
 * Every gap is the modelled one, so the stop closes on screen exactly when the solver says it does.
 */
export function drawStrut(ctx: Ctx, width: number, height: number, state: StrutState) {
  const { axle, divorced, color, shaftMm, freeMm, peakMm } = state
  // The drawing scales with the panel; the travel labels beside it stay a readable size.
  const need = divorced ? 238 : 196
  const labelPx = 32
  const px = Math.min(height / 330, (width - labelPx) / need)
  const w = width / px
  const h = height / px
  ctx.save()
  ctx.scale(px, px)

  const mount = 34
  const left = (w - labelPx / px - need) / 2
  const x = left + (divorced ? 158 : 90)
  const stopTop = mount + axle.packerMm
  const contact = mount + axle.packerMm + axle.stopMm
  const rest = contact + freeMm
  const bodyTop = rest - shaftMm
  const stopLength = Math.min(axle.stopMm, Math.max(axle.stopMm * 0.2, bodyTop - stopTop))
  const squash = axle.stopMm > 0 ? 1 - stopLength / axle.stopMm : 0
  const springOuter = state.full ? 92 : 122
  const rulerX = left + need - 18

  // Travel scale: zero is static ride height, bump is up.
  const y = (travel: number) => rest - travel
  ctx.fillStyle = 'rgb(179 38 30 / 0.1)'
  ctx.fillRect(rulerX - 2, mount, 30, Math.max(0, contact - mount))
  ctx.strokeStyle = COLORS.line
  ctx.lineWidth = 1 / px
  ctx.fillStyle = COLORS.ink2
  ctx.font = `${13 / px}px 'Sofia Sans Semi Condensed Variable', sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.beginPath()
  for (let mm = -120; mm <= 160; mm += 10) {
    const at = y(mm)
    if (at < mount || at > h - 10) continue
    const major = mm % 50 === 0
    ctx.moveTo(rulerX, at)
    ctx.lineTo(rulerX + (major ? 14 : 7), at)
    if (major) ctx.fillText(mm > 0 ? `+${mm}` : String(mm), rulerX + 17, at)
  }
  ctx.moveTo(rulerX, mount)
  ctx.lineTo(rulerX, h - 10)
  ctx.stroke()
  ctx.strokeStyle = COLORS.fail
  ctx.lineWidth = 1.5 / px
  ctx.beginPath()
  ctx.moveTo(x, contact)
  ctx.lineTo(rulerX + 14, contact)
  ctx.setLineDash([5 / px, 4 / px])
  ctx.stroke()
  ctx.setLineDash([])

  const inner = () => {
    // Shaft
    ctx.fillStyle = metal(ctx, x, 22, '#9aa3a4', '#f3f6f5')
    ctx.fillRect(x - 11, mount - 16, 22, Math.max(0, bodyTop - mount + 30))
    // Packers
    for (let used = 0; used < axle.packerMm; used += 5) {
      const thick = Math.min(5, axle.packerMm - used)
      plate(ctx, x, mount + used, 58, Math.max(1, thick - 0.8), '#57635d', 1)
    }
    // Bump stop: bellows that shorten and bulge as it is crushed
    if (axle.stopMm > 0) {
      const bulge = 1 + squash * 0.45
      const rings = 3
      const wTop = 54 * bulge
      const wEnd = 38 * bulge
      const ring = stopLength / rings
      ctx.fillStyle = state.kick ? COLORS.fail : '#d9a441'
      ctx.strokeStyle = state.kick ? tint(COLORS.fail, -0.4) : '#86611d'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      const side = (s: 1 | -1, i: number) => {
        const a = (wTop + ((wEnd - wTop) * i) / rings) / 2
        return x + s * a
      }
      ctx.moveTo(side(-1, 0), stopTop)
      ctx.lineTo(side(1, 0), stopTop)
      for (let i = 0; i < rings; i += 1) {
        ctx.quadraticCurveTo(
          side(1, i) + 5,
          stopTop + ring * (i + 0.5),
          side(1, i + 1) - 3,
          stopTop + ring * (i + 1),
        )
      }
      ctx.lineTo(side(-1, rings) + 3, stopTop + stopLength)
      for (let i = rings - 1; i >= 0; i -= 1) {
        ctx.quadraticCurveTo(
          side(-1, i) - 5,
          stopTop + ring * (i + 0.5),
          side(-1, i),
          stopTop + ring * i,
        )
      }
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    }
    // Damper body
    ctx.fillStyle = metal(ctx, x, 52, '#39434a', '#8f9ba1')
    ctx.beginPath()
    ctx.roundRect(x - 26, bodyTop, 52, h, 4)
    ctx.fill()
    plate(ctx, x, bodyTop - 2, 58, 12, '#20282b')
  }

  if (divorced) {
    inner()
    const springX = left + 60
    const travel = axle.damperMR > 0 ? (shaftMm / axle.damperMR) * axle.springMR : 0
    const top = mount + 96
    const bottom = top + 178 - travel
    plate(ctx, springX, top - 12, 118, 12, '#57635d')
    drawCoils(ctx, springX, top, bottom, 108, axle.spring, color)
    plate(ctx, springX, bottom, 118, 12, '#57635d')
    // Lower arm carries both seats.
    ctx.strokeStyle = '#57635d'
    ctx.lineWidth = 16
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(springX - 44, bottom + 22)
    ctx.lineTo(x + 20, bottom + 40)
    ctx.stroke()
  } else {
    const seat = bodyTop + 92
    drawCoils(ctx, x, mount + 4, seat, springOuter, axle.spring, color, inner)
    plate(ctx, x, seat, springOuter + 10, 11, '#57635d')
    if (state.full) for (let i = 0; i < 7; i += 1) plate(ctx, x, seat + 15 + i * 9, 56, 4, '#20282b', 1)
  }

  // O-ring telltale left at the deepest travel of the run.
  const ring = Math.max(mount, y(peakMm))
  ctx.fillStyle = COLORS.signal
  ctx.strokeStyle = '#6b5104'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.roundRect(x - 18, ring - 4, 36, 7, 3.5)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(rulerX - 13, ring - 6)
  ctx.lineTo(rulerX - 1, ring)
  ctx.lineTo(rulerX - 13, ring + 6)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Live pointer
  ctx.fillStyle = COLORS.ink
  ctx.beginPath()
  ctx.moveTo(rulerX - 17, bodyTop - 8)
  ctx.lineTo(rulerX, bodyTop)
  ctx.lineTo(rulerX - 17, bodyTop + 8)
  ctx.closePath()
  ctx.fill()

  plate(ctx, x, mount - 14, divorced ? 96 : 150, 14, '#2f3a35')
  ctx.restore()
}
