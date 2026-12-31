import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { useReportFocus } from './report-focus'
import { useScrollHover } from './use-scroll-hover'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog'

function Recommendation({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button
          size="lg"
          className="recommend-button"
          onClick={() => onOpenChange(true)}
        >
          Показать рекомендацию <ArrowRight aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="recommend-dialog">
        <DialogHeader>
          <DialogTitle>Свою команду стоит проверить в пилоте.</DialogTitle>
          <DialogDescription>
            Начать с вечернего потока и горячих заявок. Подрядчика сохранить для
            подстраховки.
          </DialogDescription>
        </DialogHeader>
        <ol className="dialog-steps">
          <li>
            <b>Организовать вечернее покрытие.</b>
            <p>
              С 18:30 до 22:30 приходит 64% контактов. Выделить ответственного
              за горячие заявки и согласовать срок человеческого ответа.
            </p>
          </li>
          <li>
            <b>Проверить качество и стоимость.</b>
            <p>
              Сравнить время первого человеческого ответа, полные оплаты за 14
              дней и стоимость продажи на сопоставимых когортах.
            </p>
          </li>
          <li>
            <b>Решить о полном переходе.</b>
            <p>
              Расчётный ориентир: 7 в смене, 10 в штате при 5/2 или 12 с
              резервом 20%. Размер вечернего пилота нужно определить отдельно.
            </p>
          </li>
        </ol>
        <p className="fine-print">
          Без зарплат, комиссии подрядчика и маржи экономическое преимущество
          собственного отдела не доказано.
        </p>
        <DialogClose asChild>
          <Button size="lg" onClick={() => onOpenChange(false)}>
            Вернуться к отчёту
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  )
}

export function Hero() {
  const {
    expanded,
    heroRevealed: revealed,
    setHeroRevealed: setRevealed,
  } = useReportFocus()
  const [dialogOpen, setDialogOpen] = useState(false)
  const section = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pointerInside = useRef(false)
  const pointerIntent = useRef(false)
  const pinned = useRef(false)
  const dismissed = useRef(false)
  const open = expanded || revealed || dialogOpen

  function clearTimer() {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }

  function revealOnHover() {
    if (open || dismissed.current || timer.current !== null) return
    timer.current = setTimeout(() => {
      timer.current = null
      setRevealed(true)
    }, 140)
  }

  function close() {
    clearTimer()
    pinned.current = false
    dismissed.current = true
    setRevealed(false)
    trigger.current?.focus({ preventScroll: true })
  }

  useEffect(() => {
    const notePointer = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') pointerIntent.current = true
    }
    const noteWheel = () => {
      pointerIntent.current = true
    }
    const noteKeyboard = () => {
      pointerIntent.current = false
    }
    const resetPointer = () => {
      clearTimer()
      pointerInside.current = false
      pinned.current = false
      dismissed.current = false
    }
    const leaveViewport = (event: PointerEvent) => {
      if (event.pointerType !== 'touch') resetPointer()
    }
    document.documentElement.addEventListener('pointerleave', leaveViewport)
    window.addEventListener('blur', resetPointer)
    document.addEventListener('pointermove', notePointer, { passive: true })
    document.addEventListener('keydown', noteKeyboard)
    document.addEventListener('wheel', noteWheel, {
      passive: true,
      capture: true,
    })
    return () => {
      document.documentElement.removeEventListener(
        'pointerleave',
        leaveViewport,
      )
      window.removeEventListener('blur', resetPointer)
      document.removeEventListener('pointermove', notePointer)
      document.removeEventListener('keydown', noteKeyboard)
      document.removeEventListener('wheel', noteWheel, true)
    }
  }, [])

  useEffect(() => {
    pinned.current = false
    dismissed.current = false
    return () => {
      if (timer.current !== null) clearTimeout(timer.current)
      timer.current = null
    }
  }, [expanded])

  function leave() {
    pointerInside.current = false
    dismissed.current = false
    clearTimer()
    const focused = document.activeElement
    const keyboardInside =
      focused &&
      section.current?.contains(focused) &&
      focused.matches(':focus-visible')
    if (dialogOpen || keyboardInside) return
    pinned.current = false
    timer.current = setTimeout(() => {
      timer.current = null
      setRevealed(false)
    }, 180)
  }

  useScrollHover(
    section,
    () => {
      pointerInside.current = true
      pointerIntent.current = true
      clearTimer()
      revealOnHover()
    },
    leave,
    !expanded,
  )

  const number = (
    <>
      <span data-testid="hero-number">64</span>
      <span
        className="intro-percent"
        data-testid="hero-percent"
        aria-hidden="true"
      >
        %
      </span>
    </>
  )

  return (
    <section
      ref={section}
      id="top"
      className="hero hero-intro"
      data-open={open}
      data-expanded={expanded}
      aria-label="Решение о собственной команде продаж"
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse') return
        pointerInside.current = true
        if (pointerIntent.current) {
          clearTimer()
          revealOnHover()
        }
      }}
      onPointerMove={(event) => {
        if (event.pointerType !== 'mouse') return
        pointerIntent.current = true
        revealOnHover()
      }}
      onWheel={(event) => {
        const underPointer = document.elementFromPoint(
          event.clientX,
          event.clientY,
        )
        if (!underPointer || !event.currentTarget.contains(underPointer)) return
        dismissed.current = false
        revealOnHover()
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') leave()
      }}
      onFocusCapture={(event) => {
        if (!expanded && event.target !== trigger.current) {
          clearTimer()
          setRevealed(true)
        }
      }}
      onBlurCapture={(event) => {
        if (
          !event.currentTarget.contains(event.relatedTarget) &&
          !pointerInside.current &&
          !dialogOpen &&
          !expanded
        ) {
          clearTimer()
          pinned.current = false
          setRevealed(false)
        }
      }}
      onKeyDown={(event) => {
        if (
          event.key === 'Escape' &&
          event.currentTarget.contains(event.target as Node) &&
          open &&
          !dialogOpen &&
          !expanded
        ) {
          event.preventDefault()
          close()
        }
      }}
    >
      {expanded ? (
        <div className="intro-number" aria-describedby="intro-description">
          {number}
        </div>
      ) : (
        <Button
          ref={trigger}
          variant="ghost"
          className="intro-number"
          aria-label="Раскрыть первый экран"
          aria-describedby="intro-description"
          aria-expanded={open}
          aria-controls="hero-navigation hero-details"
          onClick={() => {
            if (pinned.current && open) close()
            else {
              clearTimer()
              pinned.current = true
              dismissed.current = false
              setRevealed(true)
            }
          }}
        >
          {number}
        </Button>
      )}
      <span className="sr-only" id="intro-description">
        64% контактов приходят с 18:30 до 22:30. Открыть решение и навигацию.
      </span>
      <header
        id="hero-navigation"
        className="site-header intro-navigation"
        aria-hidden={!open}
        inert={!open}
      >
        <a
          className="wordmark"
          href="#top"
          aria-label="NovaSkill, начало отчёта"
        >
          nova<span>skill</span>
        </a>
        <span className="report-label">Отдел продаж</span>
        <nav aria-label="Разделы отчёта">
          <a href="#demand">Данные</a>
          <a href="#funnel">Конверсия</a>
          <a href="#team">
            Команда <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </nav>
      </header>
      <div
        id="hero-details"
        className="intro-details"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="intro-reveal">
          <p className="intro-caption">
            контактов приходят вечером <span>18:30–22:30</span>
          </p>
          <h1 id="report-title">
            Свой отдел. <br />
            Начать <span>с вечера.</span>
          </h1>
          <p className="intro-summary">
            Запустить пилот на вечернем потоке и горячих заявках. Сравнить
            скорость ответа, оплаты и стоимость продажи.
          </p>
          <Recommendation
            open={dialogOpen}
            onOpenChange={(next) => {
              clearTimer()
              setRevealed(true)
              setDialogOpen(next)
            }}
          />
        </div>
      </div>
    </section>
  )
}
