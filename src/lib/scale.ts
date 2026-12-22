/** Round tick values covering [min, max] with roughly `count` steps. */
export function ticks(min: number, max: number, count: number): number[] {
  const span = max - min
  if (!(span > 0)) return [min]
  const raw = span / count
  const power = 10 ** Math.floor(Math.log10(raw))
  const unit = [1, 2, 2.5, 5, 10].find((u) => u * power >= raw - 1e-12)! * power
  const out: number[] = []
  for (let v = Math.ceil(min / unit - 1e-9) * unit; v <= max + unit * 1e-9; v += unit) {
    out.push(Number(v.toFixed(10)))
  }
  return out
}

/** Expands a data range outwards to the nearest round tick. */
export function niceRange(min: number, max: number, count = 4): [number, number] {
  if (!(max > min)) return [min - 1, max + 1]
  const t = ticks(min, max, count)
  const unit = t.length > 1 ? t[1]! - t[0]! : max - min
  return [Math.floor(min / unit + 1e-9) * unit, Math.ceil(max / unit - 1e-9) * unit]
}

export const plain = (value: number, digits = 2): string => {
  const text = value.toFixed(digits)
  const trimmed = text.includes('.') ? text.replace(/\.?0+$/, '') : text
  return trimmed === '-0' ? '0' : trimmed.replace('-', '−')
}
