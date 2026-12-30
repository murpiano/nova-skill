import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { Button } from '@/shared/ui/button'

type ActiveSection = { id: string; pinned: boolean } | null

type FocusState = {
  active: ActiveSection
  expanded: boolean
  preview: (id: string) => void
  leave: (id: string, preserveKeyboardFocus: boolean) => void
  pin: (id: string) => void
  close: (id: string) => void
}

const FocusContext = createContext<FocusState | null>(null)
const HOVER_INTENT_MS = 140
const LEAVE_GRACE_MS = 180

export function FocusReport({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveSection>(null)
  const [expanded, setExpanded] = useState(false)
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
    preview(id) {
      clearTimer()
      if (expanded) return
      timer.current = setTimeout(() => {
        setActive((current) =>
          current?.pinned ? current : { id, pinned: false },
        )
      }, HOVER_INTENT_MS)
    },
    leave(id, preserveKeyboardFocus) {
      clearTimer()
      if (preserveKeyboardFocus) return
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
      setActive({ id, pinned: true })
    },
    close(id) {
      clearTimer()
      setActive((current) => (current?.id === id ? null : current))
    },
  }

  return (
    <FocusContext.Provider value={value}>
      <div className="focus-report" data-expanded={expanded}>
        <div className="fog-canvas">{children}</div>
        <div className="focus-toolbar">
          <Button
            variant="ghost"
            aria-pressed={expanded}
            onClick={() => {
              clearTimer()
              setActive(null)
              setExpanded(!expanded)
            }}
          >
            {expanded ? 'Свернуть детали' : 'Раскрыть всё'}
          </Button>
        </div>
      </div>
    </FocusContext.Provider>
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
  const focus = useContext(FocusContext)
  const trigger = useRef<HTMLButtonElement>(null)
  const detail = useRef<HTMLDivElement>(null)
  const pointerInside = useRef(false)
  if (!focus) throw new Error('FocusSection requires FocusReport')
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
      id={id}
      className={`fog-section fog-${id}`}
      data-open={open}
      aria-labelledby={`${id}-title`}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse') return
        pointerInside.current = true
        if (!open) setOrigin(event.clientX, event.clientY)
        focus.preview(id)
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== 'mouse') return
        pointerInside.current = false
        const focused = document.activeElement
        focus.leave(
          id,
          Boolean(
            focused &&
            event.currentTarget.contains(focused) &&
            focused.matches(':focus-visible'),
          ),
        )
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
            {!focus.expanded && (
              <Button
                variant="ghost"
                className="fog-dismiss"
                aria-label="Свернуть раздел"
                onClick={() => {
                  focus.close(id)
                  trigger.current?.focus({ preventScroll: true })
                }}
              >
                Свернуть
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
