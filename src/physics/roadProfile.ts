import type { Road } from '../types'

const TWO_PI = 2 * Math.PI

export function roadAt(road: Road, x: number): { height: number; slope: number } {
  const position = road.loopable ? ((x % road.lengthM) + road.lengthM) % road.lengthM : x

  let height = 0
  let slope = 0

  for (const feature of road.features) {
    const s = (position - feature.startM) / feature.lengthM
    if (s <= 0 || s >= 1) continue

    const amplitude = feature.amplitudeMm / 1000
    const inverseLength = 1 / feature.lengthM

    switch (feature.type) {
      case 'haversine-bump':
      case 'haversine-dip': {
        const angle = TWO_PI * s
        height += (amplitude * (1 - Math.cos(angle))) / 2
        slope += amplitude * Math.PI * Math.sin(angle) * inverseLength
        break
      }
      case 'sine-wave': {
        const cycles = feature.cycles ?? 1
        const waveAngle = TWO_PI * cycles * s
        const windowAngle = Math.PI * s
        const sinWave = Math.sin(waveAngle)
        const cosWave = Math.cos(waveAngle)
        const sinWindow = Math.sin(windowAngle)
        const cosWindow = Math.cos(windowAngle)

        height += amplitude * sinWave * sinWindow
        slope +=
          amplitude *
          inverseLength *
          (TWO_PI * cycles * cosWave * sinWindow + Math.PI * sinWave * cosWindow)
        break
      }
      case 'kerb-ripple': {
        const cycles = feature.cycles ?? 1
        const waveAngle = TWO_PI * cycles * s
        const windowAngle = Math.PI * s
        const sinWave = Math.sin(waveAngle)
        const cosWave = Math.cos(waveAngle)
        const sinWindow = Math.sin(windowAngle)
        const cosWindow = Math.cos(windowAngle)
        const wave = (1 - cosWave) / 2

        height += amplitude * wave * sinWindow
        slope +=
          amplitude *
          inverseLength *
          (Math.PI * cycles * sinWave * sinWindow + Math.PI * wave * cosWindow)
        break
      }
    }
  }

  return { height, slope }
}
