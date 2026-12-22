import { useEffect, useRef, type RefObject } from 'react'
import type { Frame } from '../physics/solver2dof'
import type { Playback } from './playback'

export type Paint = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  frame: Frame,
  time: number,
) => void

/** Keeps a canvas at device resolution and repaints it whenever the playback clock moves. */
export function useCanvas(playback: Playback, paint: Paint): RefObject<HTMLCanvasElement | null> {
  const ref = useRef<HTMLCanvasElement>(null)
  const latest = useRef(paint)

  useEffect(() => {
    latest.current = paint
    playback.emit()
  }, [paint, playback])

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let width = 0
    let height = 0
    const unsubscribe = playback.subscribe((frame, time) => {
      // Not laid out yet, or hidden: there is nothing sensible to draw.
      if (width < 40 || height < 40) return
      const dpr = Math.min(2.5, window.devicePixelRatio || 1)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      latest.current(ctx, width, height, frame, time)
    })
    const resize = () => {
      const dpr = Math.min(2.5, window.devicePixelRatio || 1)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      playback.emit()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    void document.fonts?.ready.then(() => playback.emit())
    return () => {
      observer.disconnect()
      unsubscribe()
    }
  }, [playback])

  return ref
}
