import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Button } from '@/shared/ui/button'
import { useScrollHover } from './use-scroll-hover'

import {
  FocusContext,
  useReportFocus,
  type ActiveSection,
  type FocusState,
} from './report-focus'

const HOVER_INTENT_MS = 140
const LEAVE_GRACE_MS = 180

export function FocusReport({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveSection>(null)
  const [expanded, setExpanded] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(false)
  const [heroRevealed, setHeroRevealed] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function clearTimer() {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current)
    },
    [],
  )

  const value: FocusState = {
    active,
    expanded,
    controlsVisible,
    setControlsVisible,
    conceal() {
      clearTimer()
      const focused = document.activeElement
      const owner = focused?.closest('section[data-open="true"]')
      if (!expanded && owner) {
        const cover = owner.querySelector<HTMLButtonElement>(
          '.fog-cover, .intro-number',
        )
        if (cover && focused !== cover) cover.focus({ preventScroll: true })
      }
      setControlsVisible(false)
      setActive(null)
      setHeroRevealed(false)
    },
    heroRevealed,
    setHeroRevealed(revealed) {
      setHeroRevealed(revealed)
      if (revealed) setControlsVisible(true)
    },
    toggleExpanded() {
      clearTimer()
      setActive(null)
      setHeroRevealed(false)
      setExpanded(!expanded)
      setControlsVisible(true)
    },
    preview(id) {
      clearTimer()
      if (expanded) return
      timer.current = setTimeout(() => {
        setActive((current) =>
          current?.pinned ? current : { id, pinned: false },
        )
        setControlsVisible(true)
      }, HOVER_INTENT_MS)
    },
    leave(id, preserveKeyboardFocus) {
      clearTimer()
      if (expanded || preserveKeyboardFocus) return
      setActive((current) =>
        current?.id === id ? { ...current, pinned: false } : current,
      )
      timer.current = setTimeout(() => {
        setActive((current) =>
          current?.id === id && !current.pinned ? null : current,
        )
      }, LEAVE_GRACE_MS)
    },
    pin(id) {
      clearTimer()
      if (expanded) return
      setActive({ id, pinned: true })
      setControlsVisible(true)
    },
    close(id) {
      clearTimer()
      setActive((current) => (current?.id === id ? null : current))
    },
  }

  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>
}

export function VisibilityToggle() {
  const focus = useReportFocus()
  const restore = useEffectEvent(() => {
    if (focus.expanded || focus.heroRevealed || focus.active) {
      focus.setControlsVisible(true)
    }
  })
  const hide = useEffectEvent(() => focus.conceal())

  useEffect(() => {
    const show = () => restore()
    const conceal = () => hide()
    const leave = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') conceal()
    }
    const root = document.documentElement
    document.addEventListener('pointermove', show, { passive: true })
    document.addEventListener('pointerdown', show, { passive: true })
    document.addEventListener('wheel', show, { passive: true })
    document.addEventListener('focusin', show)
    root.addEventListener('pointerleave', leave)
    window.addEventListener('blur', conceal)
    return () => {
      document.removeEventListener('pointermove', show)
      document.removeEventListener('pointerdown', show)
      document.removeEventListener('wheel', show)
      document.removeEventListener('focusin', show)
      root.removeEventListener('pointerleave', leave)
      window.removeEventListener('blur', conceal)
    }
  }, [])

  return (
    <div
      className="visibility-control"
      data-visible={focus.controlsVisible}
      data-expanded={focus.expanded}
    >
      <Button
        variant="ghost"
        className="visibility-toggle"
        role="switch"
        aria-checked={!focus.expanded}
        aria-label="Скрывать содержимое"
        title="Скрывать содержимое"
        onClick={focus.toggleExpanded}
      >
        <span className="visibility-track" aria-hidden="true">
          <span className="visibility-thumb" />
        </span>
      </Button>
    </div>
  )
}

export function FocusSections({ children }: { children: ReactNode }) {
  const { expanded } = useReportFocus()
  return (
    <div className="focus-report" data-expanded={expanded}>
      <div className="fog-canvas">{children}</div>
    </div>
  )
}

export function FocusSection({
  id,
  title,
  label,
  summary,
  children,
}: {
  id: string
  title: string
  label: string
  summary: ReactNode
  children: ReactNode
}) {
  const focus = useReportFocus()
  const section = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const detail = useRef<HTMLDivElement>(null)
  const pointerInside = useRef(false)
  const open = focus.expanded || focus.active?.id === id

  function setOrigin(clientX?: number, clientY?: number) {
    const node = detail.current
    if (!node) return
    const bounds = node.getBoundingClientRect()
    const x = clientX === undefined ? bounds.width / 2 : clientX - bounds.left
    const y = clientY === undefined ? bounds.height / 2 : clientY - bounds.top
    const radius =
      Math.hypot(
        Math.max(Math.abs(x), Math.abs(bounds.width - x)),
        Math.max(Math.abs(y), Math.abs(bounds.height - y)),
      ) + 180
    node.style.setProperty('--fog-x', `${x}px`)
    node.style.setProperty('--fog-y', `${y}px`)
    node.style.setProperty('--fog-reach', `${radius}px`)
  }

  function enter(x: number, y: number) {
    pointerInside.current = true
    if (!open) setOrigin(x, y)
    focus.preview(id)
  }

  function leave() {
    pointerInside.current = false
    const focused = document.activeElement
    focus.leave(
      id,
      Boolean(
        focused &&
        section.current?.contains(focused) &&
        focused.matches(':focus-visible'),
      ),
    )
  }

  useScrollHover(section, enter, leave, !focus.expanded)

  const cover = (
    <>
      <span className="fog-number" id={`${id}-summary`}>
        {summary}
      </span>
      <span className="fog-title">{title}</span>
    </>
  )

  return (
    <section
      ref={section}
      id={id}
      className={`fog-section fog-${id}`}
      data-open={open}
      aria-labelledby={`${id}-title`}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') enter(event.clientX, event.clientY)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') leave()
      }}
      onFocusCapture={(event) => {
        if (event.target !== trigger.current) focus.pin(id)
      }}
      onBlurCapture={(event) => {
        if (
          !event.currentTarget.contains(event.relatedTarget) &&
          !pointerInside.current
        ) {
          focus.close(id)
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open && !focus.expanded) {
          event.preventDefault()
          focus.close(id)
          trigger.current?.focus({ preventScroll: true })
        }
      }}
    >
      <h2 id={`${id}-title`} aria-label={title} className="fog-heading">
        {focus.expanded ? (
          <span className="fog-cover">{cover}</span>
        ) : (
          <Button
            ref={trigger}
            variant="ghost"
            className="fog-cover"
            aria-label={title}
            aria-describedby={`${id}-summary`}
            aria-expanded={open}
            aria-controls={`${id}-details`}
            onClick={() => {
              if (focus.active?.id === id && focus.active.pinned) {
                focus.close(id)
              } else {
                if (!open) setOrigin()
                focus.pin(id)
              }
            }}
          >
            {cover}
          </Button>
        )}
      </h2>
      <div
        id={`${id}-details`}
        className="fog-details"
        role="region"
        aria-labelledby={`${id}-title`}
        aria-hidden={!open}
        inert={!open}
      >
        <div className="fog-reveal">
          <div className="fog-body" ref={detail}>
            <p className="eyebrow fog-context">{label}</p>
            {children}
          </div>
        </div>
      </div>
    </section>
  )
}
