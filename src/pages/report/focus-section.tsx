import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'

type ActiveSection = { id: string; pinned: boolean } | null

type FocusState = {
  active: ActiveSection
  expanded: boolean
  preview: (id: string) => void
  leave: (id: string) => void
  keep: () => void
  pin: (id: string) => void
  close: (id: string) => void
}

const FocusContext = createContext<FocusState | null>(null)
const HOVER_INTENT_MS = 150
const LEAVE_GRACE_MS = 220

export function FocusReport({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveSection>(null)
  const [expanded, setExpanded] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function keep() {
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
    keep,
    preview(id) {
      keep()
      if (expanded) return
      timer.current = setTimeout(() => {
        setActive((current) =>
          current?.pinned ? current : { id, pinned: false },
        )
      }, HOVER_INTENT_MS)
    },
    leave(id) {
      keep()
      timer.current = setTimeout(() => {
        setActive((current) =>
          current?.id === id && !current.pinned ? null : current,
        )
      }, LEAVE_GRACE_MS)
    },
    pin(id) {
      keep()
      setActive({ id, pinned: true })
    },
    close(id) {
      keep()
      setActive((current) => (current?.id === id ? null : current))
    },
  }

  return (
    <FocusContext.Provider value={value}>
      <div className="focus-report" data-expanded={expanded}>
        <div className="focus-toolbar">
          <p>
            <span className="hover-instruction">
              Наведите на раздел, чтобы увидеть детали.
            </span>
            <span className="touch-instruction">
              Нажмите на раздел, чтобы увидеть детали.
            </span>
          </p>
          <Button
            variant="ghost"
            onClick={() => {
              keep()
              setActive(null)
              setExpanded(!expanded)
            }}
            aria-pressed={expanded}
          >
            {expanded ? 'Свернуть детали' : 'Раскрыть всё'}
          </Button>
        </div>
        {children}
      </div>
    </FocusContext.Provider>
  )
}

export function FocusSection({
  id,
  title,
  label,
  summary,
  className = '',
  children,
}: {
  id: string
  title: string
  label: string
  summary: ReactNode
  className?: string
  children: ReactNode
}) {
  const focus = useContext(FocusContext)
  const returnFocus = useRef(false)
  const closeButton = useRef<HTMLButtonElement>(null)
  if (!focus) throw new Error('FocusSection requires FocusReport')
  const open = focus.active?.id === id
  const isNight = className.includes('funnel-section')

  const heading = (
    <>
      <span className="focus-heading-copy">
        <span className="eyebrow">{label}</span>
        <span className="focus-title">{title}</span>
      </span>
      {!focus.expanded && (
        <span className="focus-summary" id={`${id}-summary`}>
          {summary}
        </span>
      )}
      {!focus.expanded && (
        <ArrowUpRight className="focus-open-icon" aria-hidden="true" />
      )}
    </>
  )

  return (
    <Popover
      open={open && !focus.expanded}
      onOpenChange={(next) => {
        if (!next) focus.close(id)
      }}
    >
      <section
        id={id}
        className={`${className} focus-section`}
        data-active={open}
        aria-labelledby={`${id}-title`}
        onPointerEnter={(event) => {
          if (event.pointerType === 'mouse') {
            if (!focus.active?.pinned) returnFocus.current = false
            focus.preview(id)
          }
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') focus.leave(id)
        }}
      >
        <h2 id={`${id}-title`} aria-label={title} className="focus-heading">
          {focus.expanded ? (
            <span className="focus-cover">{heading}</span>
          ) : (
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                className="focus-cover"
                aria-label={title}
                aria-describedby={`${id}-summary`}
                onClick={(event) => {
                  event.preventDefault()
                  returnFocus.current = true
                  focus.pin(id)
                  if (open) closeButton.current?.focus()
                }}
              >
                {heading}
              </Button>
            </PopoverTrigger>
          )}
        </h2>
        {focus.expanded && <div className="focus-inline">{children}</div>}
      </section>
      <PopoverContent
        className={`focus-panel ${isNight ? 'funnel-section focus-panel-night' : ''} focus-panel-${id}`}
        align="start"
        side="bottom"
        sideOffset={10}
        collisionPadding={16}
        aria-labelledby={`${id}-panel-title`}
        onPointerEnter={focus.keep}
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') focus.leave(id)
        }}
        onPointerDownCapture={() => {
          returnFocus.current = true
          focus.pin(id)
        }}
        onFocusCapture={() => {
          returnFocus.current = true
          focus.pin(id)
        }}
        onOpenAutoFocus={(event) => {
          if (!focus.active?.pinned) event.preventDefault()
        }}
        onCloseAutoFocus={(event) => {
          if (!returnFocus.current || (focus.active && focus.active.id !== id))
            event.preventDefault()
        }}
      >
        <div className="focus-panel-header">
          <div>
            <span className="eyebrow">{label}</span>
            <h3 id={`${id}-panel-title`}>{title}</h3>
          </div>
          <Button
            variant="ghost"
            size="icon-lg"
            ref={closeButton}
            aria-label="Закрыть раздел"
            onClick={() => focus.close(id)}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        <div className="focus-panel-body">{children}</div>
      </PopoverContent>
    </Popover>
  )
}
