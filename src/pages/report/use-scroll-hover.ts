import { useEffect, useEffectEvent, type RefObject } from 'react'

type Point = { x: number; y: number }
type Region = {
  element: RefObject<HTMLElement | null>
  enter: (point: Point) => void
  leave: () => void
}

const regions = new Set<Region>()

function observeScrollHover() {
  let pointer: Point | null = null
  let current: Region | undefined
  let frame = 0

  const regionAt = ({ x, y }: Point) => {
    const hit = document.elementFromPoint(x, y)
    return [...regions].find((region) => region.element.current?.contains(hit))
  }
  const resolve = () => {
    frame = 0
    if (!pointer || document.body.hasAttribute('data-scroll-locked')) return
    const next = regionAt(pointer)
    if (next === current) return
    current?.leave()
    current = next
    current?.enter(pointer)
  }
  const schedule = () => {
    if (pointer && !frame) frame = requestAnimationFrame(resolve)
  }
  const move = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') {
      pointer = { x: event.clientX, y: event.clientY }
      // Native boundary handlers already process ordinary pointer movement.
      current = regionAt(pointer)
    }
  }
  const wheel = (event: WheelEvent) => {
    pointer = { x: event.clientX, y: event.clientY }
    schedule()
  }
  const forgetPointer = () => {
    pointer = null
    cancelAnimationFrame(frame)
    frame = 0
    current = undefined
  }
  const reset = () => {
    current?.leave()
    forgetPointer()
  }
  const touch = (event: PointerEvent) => {
    if (event.pointerType === 'touch') reset()
  }
  const leaveViewport = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') reset()
  }
  const root = document.documentElement
  document.addEventListener('pointermove', move, { passive: true })
  document.addEventListener('pointerdown', touch, { passive: true })
  document.addEventListener('keydown', forgetPointer)
  document.addEventListener('wheel', wheel, { passive: true })
  window.addEventListener('scroll', schedule, { passive: true })
  root.addEventListener('pointerleave', leaveViewport)
  window.addEventListener('blur', reset)
  return () => {
    cancelAnimationFrame(frame)
    document.removeEventListener('pointermove', move)
    document.removeEventListener('pointerdown', touch)
    document.removeEventListener('keydown', forgetPointer)
    document.removeEventListener('wheel', wheel)
    window.removeEventListener('scroll', schedule)
    root.removeEventListener('pointerleave', leaveViewport)
    window.removeEventListener('blur', reset)
  }
}

let stopObserving: (() => void) | undefined

export function useScrollHover(
  element: RefObject<HTMLElement | null>,
  onEnter: (x: number, y: number) => void,
  onLeave: () => void,
  enabled: boolean,
) {
  const enter = useEffectEvent(onEnter)
  const leave = useEffectEvent(onLeave)

  useEffect(() => {
    if (!enabled) return
    const region: Region = {
      element,
      enter: ({ x, y }) => enter(x, y),
      leave: () => leave(),
    }
    regions.add(region)
    if (regions.size === 1) stopObserving = observeScrollHover()
    return () => {
      regions.delete(region)
      if (regions.size === 0) {
        stopObserving?.()
        stopObserving = undefined
      }
    }
  }, [element, enabled])
}
