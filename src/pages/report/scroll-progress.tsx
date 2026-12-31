import { useEffect, useRef } from 'react'

export function ScrollProgress() {
  const progress = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const root = document.documentElement
      const range = root.scrollHeight - root.clientHeight
      const value =
        range > 0 ? Math.min(1, Math.max(0, window.scrollY / range)) : 0
      progress.current?.style.setProperty('--scroll-progress', String(value))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    const observer = new ResizeObserver(schedule)
    observer.observe(document.documentElement)
    observer.observe(document.body)
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('resize', schedule)
    schedule()

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('resize', schedule)
    }
  }, [])

  return <div ref={progress} className="scroll-progress" aria-hidden="true" />
}
