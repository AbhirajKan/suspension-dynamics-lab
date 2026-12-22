import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

/** Measured content width, so SVG text is drawn at its real size instead of being scaled. */
export function useWidth<T extends HTMLElement>(initial = 640): [RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(initial)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const update = () => setWidth(Math.max(240, Math.round(element.clientWidth)))
    const observer = new ResizeObserver(update)
    observer.observe(element)
    update()
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}
