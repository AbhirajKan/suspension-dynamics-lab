import type { Setup } from '../state/setup'
import type { Road } from '../types'
import { DT, simulate, type Frame } from './solver2dof'

export type Point = { t: number; front: number; rear: number }

export type Response = {
  points: Point[]
  delay: number
  /** When each axle reaches the bump (s). */
  arrival: { front: number; rear: number }
  frontPeak: Point
  rearPeak: Point
  convergence: number | null
  settled: number | null
  envelope: number
}

const SAMPLE_STEP = 0.005
const SAMPLE_COUNT = 401

function interpolatePoints(frames: Frame[]): Point[] {
  return Array.from({ length: SAMPLE_COUNT }, (_, index) => {
    const t = index * SAMPLE_STEP
    const position = t / DT
    const left = Math.min(Math.floor(position), frames.length - 1)
    const right = Math.min(left + 1, frames.length - 1)
    const amount = position - left
    const front = frames[left].front.height * (1 - amount) + frames[right].front.height * amount
    const rear = frames[left].rear.height * (1 - amount) + frames[right].rear.height * amount

    return { t, front: front * 1000, rear: rear * 1000 }
  })
}

function firstPeak(points: Point[], axle: 'front' | 'rear', arrival: number): Point {
  let fallback: Point | undefined

  for (const point of points) {
    if (point.t >= arrival && (!fallback || point[axle] > fallback[axle])) {
      fallback = point
    }
  }

  for (let index = 1; index < points.length - 1; index += 1) {
    const point = points[index]
    if (point.t < arrival) continue

    const value = point[axle]
    if (value > 0 && value > points[index - 1][axle] && value >= points[index + 1][axle]) {
      return point
    }
  }

  return fallback ?? points[0]
}

function difference(point: Point): number {
  return point.front - point.rear
}

function findConvergence(points: Point[], rearArrival: number): number | null {
  let previousIndex = 0
  let previousDifference = difference(points[0])

  for (let index = 1; index < points.length; index += 1) {
    const currentDifference = difference(points[index])
    if (currentDifference === 0) continue

    if (previousDifference !== 0 && Math.sign(currentDifference) !== Math.sign(previousDifference)) {
      const start = points[previousIndex]
      const end = points[index]
      const crossing =
        start.t + (previousDifference / (previousDifference - currentDifference)) * (end.t - start.t)

      if (crossing >= rearArrival) {
        const frontVelocity = (end.front - start.front) / (end.t - start.t)
        const rearVelocity = (end.rear - start.rear) / (end.t - start.t)
        if (frontVelocity * rearVelocity > 0) return crossing
      }
    }

    previousIndex = index
    previousDifference = currentDifference
  }

  return null
}

function findSettled(points: Point[], envelope: number): number | null {
  let lastExit = -1

  for (let index = 0; index < points.length; index += 1) {
    const point = points[index]
    if (Math.abs(point.front) > envelope || Math.abs(point.rear) > envelope) {
      lastExit = index
    }
  }

  if (lastExit < 0 || lastExit >= points.length - 1) return null
  return points[lastExit + 1].t
}

export function impulse(s: Setup, road: Road, speedKmh: number): Response {
  const frames = simulate(s, road, speedKmh, 2)
  const points = interpolatePoints(frames)
  const speed = speedKmh / 3.6
  const delay = s.baseMm / 1000 / speed
  const frontArrival = Math.min(...road.features.map((f) => f.startM)) / speed
  const rearArrival = frontArrival + delay
  const frontPeak = firstPeak(points, 'front', frontArrival)
  const rearPeak = firstPeak(points, 'rear', rearArrival)
  const globalPeak = points.reduce(
    (peak, point) => Math.max(peak, Math.abs(point.front), Math.abs(point.rear)),
    0,
  )
  const envelope = globalPeak * 0.05

  return {
    points,
    delay,
    arrival: { front: frontArrival, rear: rearArrival },
    frontPeak,
    rearPeak,
    convergence: findConvergence(points, rearArrival),
    settled: findSettled(points, envelope),
    envelope,
  }
}
