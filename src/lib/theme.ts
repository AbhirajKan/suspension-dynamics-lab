export const COLORS = {
  ink: '#18211d',
  ink2: '#4c5a53',
  line: '#b6bfb5',
  grid: '#dde2da',
  face: '#f6f7f3',
  enamel: '#cad1c9',
  dark: '#1d2823',
  front: '#0a6fb0',
  rear: '#c8470f',
  signal: '#f2b90c',
  fail: '#b3261e',
}
export const FONT = "'Sofia Sans Semi Condensed Variable', 'Arial Narrow', system-ui, sans-serif"
export const SIDE_COLOR = { front: COLORS.front, rear: COLORS.rear }

function channels(hex: string): number[] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

/** Mixes a hex colour towards white (amount > 0) or black (amount < 0). */
export function tint(hex: string, amount: number): string {
  const to = amount > 0 ? 255 : 0
  const k = Math.abs(amount)
  return `rgb(${channels(hex)
    .map((c) => Math.round(c + (to - c) * k))
    .join(' ')})`
}
