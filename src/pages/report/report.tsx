import { useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  Info,
  Minus,
  Plus,
  Users,
} from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Slider } from '@/shared/ui/slider'
import { SegmentedControl } from '@/shared/ui/segmented-control'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/ui/dialog'
import { calculateStaffing } from '@/features/staffing/model'
import { format, funnels, periods, stages } from './data'
import { DemandClock } from './demand-clock'

const statusNames = { deficit: 'Дефицит', balance: 'Баланс', reserve: 'Резерв' }

function Recommendation({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="lg"
          onClick={() => setOpen(true)}
          className={compact ? 'recommend-secondary' : 'recommend-button'}
        >
          Показать рекомендацию <ArrowUpRight aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="recommend-dialog">
        <DialogHeader>
          <span className="eyebrow">Решение для NovaSkill</span>
          <DialogTitle>Свою команду стоит проверить в пилоте.</DialogTitle>
          <DialogDescription>
            Переходить поэтапно, сохраняя подрядчика как подстраховку на время
            проверки.
          </DialogDescription>
        </DialogHeader>
        <div className="recommend-numbers">
          <div>
            <strong>7</strong>
            <span>в смене</span>
          </div>
          <div>
            <strong>10</strong>
            <span>штат при 5/2</span>
          </div>
          <div>
            <strong>12</strong>
            <span>с резервом 20%</span>
          </div>
        </div>
        <p>
          Поток тёплых контактов вырос на 91% с июня, а медиана первого касания
          составляет 8 ч 40 мин. Начните с вечернего покрытия 18:30–22:30 и
          отдельной очереди горячих заявок.
        </p>
        <p>
          В пилоте сравнивайте скорость первого человеческого ответа и полную
          оплату за 14 дней на сопоставимых когортах. Масштабируйте команду
          после подтверждения качества и стоимости продаж.
        </p>
        <div className="notice">
          <Info size={18} aria-hidden="true" />
          <p>
            10–12 сотрудников – ориентир по суточной мощности. Резерв 20% выбран
            для сценария. Вечернее расписание, пики и экономическая выгода
            требуют отдельной проверки.
          </p>
        </div>
        <DialogClose asChild>
          <Button className="w-full" size="lg" onClick={() => setOpen(false)}>
            Понятно, вернуться к отчёту
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  )
}

function DemandChart({
  selected,
  onSelect,
}: {
  selected: number
  onSelect: (index: number) => void
}) {
  return (
    <div
      className="demand-chart"
      role="group"
      aria-label="Среднесуточный поток по месяцам"
    >
      <div className="chart-scale" aria-hidden="true">
        {[200, 150, 100, 50, 0].map((n) => (
          <span key={n}>{n}</span>
        ))}
      </div>
      <div className="chart-plot">
        <div className="chart-grid" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((n) => (
            <i key={n} />
          ))}
        </div>
        {periods.map((month, index) => (
          <button
            key={month.id}
            className={`month-group ${selected === index ? 'selected' : ''}`}
            onClick={() => onSelect(index)}
            aria-pressed={selected === index}
            aria-label={`${month.name}: ${month.warm} тёплых контактов, ${month.hot} горячих заявок в день`}
          >
            <div className="month-bars" aria-hidden="true">
              <div
                className="bar warm-bar"
                style={{ height: `${month.warm / 2}%` }}
              >
                <span>{month.warm}</span>
              </div>
              <div
                className="bar hot-bar"
                style={{ height: `${month.hot / 2}%` }}
              >
                <span>{month.hot}</span>
              </div>
            </div>
            <span className="month-label">{month.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function StaffingCalculator() {
  const [managers, setManagers] = useState(7)
  const [schedule, setSchedule] = useState<'five' | 'six'>('five')
  const [extra, setExtra] = useState<'0' | '20' | '30'>('20')
  const result = calculateStaffing(
    managers,
    schedule === 'five' ? 5 : 6,
    Number(extra),
  )
  return (
    <section
      id="team"
      className="section staffing-section"
      aria-labelledby="team-title"
    >
      <div className="section-heading">
        <div>
          <span className="eyebrow">Соберите свою смену</span>
          <h2 id="team-title">
            Соберите смену.
            <br />
            Проверьте нагрузку.
          </h2>
        </div>
        <p>
          Меняйте размер смены.
          <br />
          Проверяйте мощность, а не количество действий.
        </p>
      </div>
      <div className="staffing-layout">
        <div className="calculator card">
          <div className="calculator-heading">
            <h3 id="manager-label">Менеджеров в смене</h3>
            <span
              className={`status status-${result.status}`}
              data-testid="status"
            >
              {result.status === 'deficit' ? (
                <Info size={14} />
              ) : (
                <Check size={14} />
              )}
              {statusNames[result.status]}
            </span>
          </div>
          <div className="manager-control">
            <Button
              variant="outline"
              size="icon-lg"
              aria-label="Уменьшить число менеджеров"
              disabled={managers === 3}
              onClick={() => setManagers(managers - 1)}
            >
              <Minus />
            </Button>
            <output
              className="manager-count"
              data-testid="manager-count"
              aria-label="Число менеджеров"
            >
              {managers}
              <span>человек</span>
            </output>
            <Button
              variant="outline"
              size="icon-lg"
              aria-label="Увеличить число менеджеров"
              disabled={managers === 12}
              onClick={() => setManagers(managers + 1)}
            >
              <Plus />
            </Button>
          </div>
          <div className="seats" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className={i < managers ? 'seat active' : 'seat'}>
                <Users size={20} />
              </div>
            ))}
          </div>
          <Slider
            min={3}
            max={12}
            step={1}
            value={[managers]}
            onValueChange={(v) => setManagers(v[0])}
            aria-label="Менеджеров в смене"
          />
          <div className="range-labels">
            <span>3 человека</span>
            <span>12 человек</span>
          </div>
          <div className="workload" aria-live="polite" aria-atomic="true">
            <div>
              <span>Нагрузка на человека</span>
              <strong data-testid="hours">
                {format(result.hoursPerManager, 1)} <small>ч / день</small>
              </strong>
            </div>
            <div>
              <span>Загрузка мощности</span>
              <strong>
                {format(result.utilization)}
                <small>%</small>
              </strong>
            </div>
          </div>
          <p
            className={`capacity-message capacity-${result.status}`}
            data-testid="capacity-message"
          >
            {result.margin < 0
              ? `Не хватает ${format(-result.margin)} ч мощности в день.`
              : `Доступно ${result.capacity} ч при потребности 48 ч. Запас ${result.margin} ч.`}{' '}
            {result.status === 'balance' && 'Минимальное суточное покрытие.'}
          </p>
        </div>
        <div className="staff-plan">
          <div className="plan-controls">
            <div>
              <span className="control-label">График сотрудника</span>
              <SegmentedControl
                label="График сотрудника"
                value={schedule}
                onChange={setSchedule}
                options={[
                  { value: 'five', label: '5/2' },
                  { value: 'six', label: '6/1' },
                ]}
              />
            </div>
            <div>
              <span className="control-label">Дополнительный резерв</span>
              <SegmentedControl
                label="Дополнительный резерв"
                value={extra}
                onChange={setExtra}
                options={[
                  { value: '0', label: '0%' },
                  { value: '20', label: '20%' },
                  { value: '30', label: '30%' },
                ]}
              />
            </div>
          </div>
          <div className="headcount" aria-live="polite" aria-atomic="true">
            <div>
              <strong data-testid="base-staff">{result.baseHeadcount}</strong>
              <span>базовый штат</span>
            </div>
            <ArrowRight aria-hidden="true" />
            <div>
              <strong data-testid="reserve-staff">
                {result.reserveHeadcount}
              </strong>
              <span>с резервом {extra}%</span>
            </div>
          </div>
          <p className="plan-summary">
            Для минимальной смены из <b>7 менеджеров</b>, каждый день. Штат
            справа не зависит от пробного значения слайдера.
          </p>
          <details className="method">
            <summary>
              Как устроен расчёт <Plus size={16} aria-hidden="true" />
            </summary>
            <div>
              <p>
                Потребность в день: ⌈48 ч ÷ 7 ч⌉ = <b>7 менеджеров</b>.
              </p>
              <p>
                Штат: ⌈7 × 7 дней ÷ {schedule === 'five' ? 5 : 6} смен⌉ ={' '}
                <b>{result.baseHeadcount} человек</b>.
              </p>
              <p>
                С резервом: ⌈7 × 7 ÷ {schedule === 'five' ? 5 : 6} ×{' '}
                {format(1 + Number(extra) / 100, 1)}⌉ ={' '}
                <b>{result.reserveHeadcount} человек</b>.
              </p>
              <p>
                Сначала округляем смену, затем штат. Резерв – дополнительные
                смены, а не процент отсутствующих. В условиях приведены 6 смен и
                отдельно запрошен график 5/2, поэтому доступны оба.
              </p>
            </div>
          </details>
          <div className="notice">
            <Info size={17} aria-hidden="true" />
            <p>
              48 ч работы в день и 7 полезных часов на человека – допущения
              задания. Они не меняются при выборе месяца. Резерв 20% не
              гарантирует покрытие запуска с 690 контактами.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export function Report() {
  const [period, setPeriod] = useState(2)
  const [funnel, setFunnel] = useState<'warm' | 'hot'>('warm')
  const month = periods[period]
  const currentFunnel = funnels[funnel]
  return (
    <>
      <a className="skip-link" href="#report">
        Перейти к отчёту
      </a>
      <header className="site-header">
        <a
          className="wordmark"
          href="#top"
          aria-label="NovaSkill, начало отчёта"
        >
          nova<span>skill</span>
          <span className="brand-dot" aria-hidden="true" />
        </a>
        <nav aria-label="Разделы отчёта">
          <a href="#demand">Спрос</a>
          <a href="#funnel">Воронка</a>
          <a href="#team">Команда</a>
        </nav>
        <a href="#decision" className="header-decision">
          К решению <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </header>
      <main id="report">
        <section id="top" className="hero" aria-labelledby="report-title">
          <div className="hero-meta">
            <span>Исследование отдела продаж</span>
            <span>Июнь – август / 2026</span>
          </div>
          <div className="hero-layout">
            <div className="hero-content">
              <h1 id="report-title">
                <span>Спрос</span>
                <span>не по</span>
                <span className="title-accent">расписанию.</span>
              </h1>
              <div className="hero-intro">
                <span className="intro-arrow" aria-hidden="true">
                  ↳
                </span>
                <p>
                  Клиенты приходят вечером.
                  <br />
                  Медиана ответа – 8 ч 40 мин.
                  <br />
                  <b>Какой должна быть своя команда?</b>
                </p>
              </div>
              <Recommendation />
            </div>
            <DemandClock />
          </div>
          <div className="hero-bottom">
            <span>Проверяем гипотезу: собственный отдел</span>
            <a href="#demand">
              От данных к решению <ArrowDown size={16} aria-hidden="true" />
            </a>
          </div>
        </section>
        <section
          id="demand"
          className="section demand-section"
          aria-labelledby="demand-title"
        >
          <div className="section-heading">
            <div>
              <span className="eyebrow">За три месяца</span>
              <h2 id="demand-title">
                Почти вдвое.
                <br />
                <span className="muted-title">Это уже другой поток.</span>
              </h2>
            </div>
            <SegmentedControl
              label="Период наблюдения"
              value={month.id}
              onChange={(v) => setPeriod(periods.findIndex((p) => p.id === v))}
              options={periods.map((p) => ({ value: p.id, label: p.name }))}
            />
          </div>
          <div className="demand-layout">
            <div
              className="demand-ledger"
              aria-live="polite"
              aria-atomic="true"
            >
              <div className="ledger-period">
                {month.name} 2026 <span>В среднем за день</span>
              </div>
              <div className="ledger-number">
                <strong data-testid="warm-kpi">{month.warm}</strong>
                <span>
                  тёплых
                  <br />
                  контактов
                </span>
              </div>
              <div className="ledger-number hot-number">
                <strong data-testid="hot-kpi">{month.hot}</strong>
                <span>
                  горячих
                  <br />
                  заявок
                </span>
              </div>
              <p className="growth-note">
                {period === 0
                  ? 'Июнь – точка отсчёта.'
                  : `+${format((month.warm / 92 - 1) * 100)}% тёплых контактов к июню.`}
              </p>
            </div>
            <div className="chart-card">
              <div className="card-heading">
                <h3>Как растёт спрос</h3>
                <span className="unit-label">Контактов / день</span>
              </div>
              <div className="chart-legend">
                <span>
                  <i className="warm-key" />
                  Тёплые
                </span>
                <span>
                  <i className="hot-key" />
                  Горячие
                </span>
              </div>
              <DemandChart selected={period} onSelect={setPeriod} />
              <p className="chart-note">
                Нажмите на месяц, чтобы сравнить. Группы не складываем:
                пересечение не задано.
              </p>
            </div>
          </div>
          <aside className="launch-strip">
            <div className="launch-label">
              <span className="eyebrow">А когда запуск?</span>
              <p>
                Поток выходит
                <br />
                на другой уровень.
              </p>
            </div>
            <div>
              <strong>420</strong>
              <span>
                контактов / день
                <br />в среднем
              </span>
            </div>
            <div>
              <strong>690</strong>
              <span>
                максимум
                <br />
                за один день
              </span>
            </div>
            <div>
              <strong>86</strong>
              <span>
                горячих заявок
                <br />в пиковый день
              </span>
            </div>
            <p className="launch-note">
              Пик обычно длится 2 дня. Максимумы не обязательно совпадают по
              дате. Для запуска нужен отдельный план подхвата.
            </p>
          </aside>
        </section>
        <section
          id="response"
          className="section response-section"
          aria-labelledby="response-title"
        >
          <div className="section-heading">
            <div>
              <span className="eyebrow">Узкое место – время</span>
              <h2 id="response-title">
                Активность есть.
                <br />
                Быстрого ответа нет.
              </h2>
            </div>
            <span className="context-tag">Текущий подрядчик</span>
          </div>
          <div className="response-layout">
            <div className="waiting-time">
              <span className="unit-label">Медиана первого касания</span>
              <div className="waiting-number">
                8<span>:</span>40
              </div>
              <span className="waiting-unit">часов / минут</span>
              <p>
                64% обращений приходят с 18:30 до 22:30. Команда нужна там, где
                клиент готов к разговору.
              </p>
            </div>
            <div className="response-main">
              <div className="response-stat">
                <strong>
                  6<span>%</span>
                </strong>
                <div>
                  <h3>
                    получают ответ
                    <br />
                    за 15 минут
                  </h3>
                  <p>До 3 рабочих часов – 34%.</p>
                </div>
              </div>
              <div
                className="response-meter"
                role="img"
                aria-label="6% за 15 минут, ещё 28% до 3 рабочих часов, остальные 66% позже или вне указанного окна"
              >
                <i />
                <i />
                <i />
              </div>
              <p className="response-caption">Вложенные группы, не сумма.</p>
              <div className="automation-note">
                <strong>65%</strong>
                <p>
                  входящих сообщений сначала встречает только автоматика.
                  Человек подключается позже или не подключается.
                </p>
              </div>
            </div>
          </div>
          <div className="activity">
            <div className="activity-team">
              <span>За день / на менеджера</span>
              <span>12 в штате · 9,2 в смене в среднем</span>
            </div>
            <dl>
              <div>
                <dd>96</dd>
                <dt>попыток звонка</dt>
              </div>
              <div>
                <dd>118</dd>
                <dt>сообщений</dt>
              </div>
              <div>
                <dd>
                  128 <small>мин</small>
                </dd>
                <dt>телефон с гудками</dt>
              </div>
              <div>
                <dd>
                  6,2 <small>ч</small>
                </dd>
                <dt>зафиксированной активности</dt>
              </div>
            </dl>
            <p>
              Активность не равна полезной работе. Действия – не уникальные
              контакты.
            </p>
          </div>
        </section>
        <section
          id="funnel"
          className="section funnel-section"
          aria-labelledby="funnel-title"
        >
          <div className="section-heading">
            <div>
              <span className="eyebrow">От интереса до оплаты</span>
              <h2 id="funnel-title">
                Готовность разная.
                <br />
                <span className="muted-title">Приоритет тоже.</span>
              </h2>
            </div>
            <SegmentedControl
              label="Тип воронки"
              value={funnel}
              onChange={setFunnel}
              options={[
                { value: 'warm', label: 'Тёплые контакты' },
                { value: 'hot', label: 'Горячие заявки' },
              ]}
            />
          </div>
          <div className={`funnel-layout funnel-${funnel}`}>
            <div
              className="funnel-chart"
              role="group"
              aria-live="polite"
              aria-label={`Воронка: ${currentFunnel.name}`}
            >
              <span className="unit-label funnel-unit">Из 100 на входе</span>
              <div className="funnel-columns">
                {stages.map((stage, i) => (
                  <div className={`funnel-column stage-${i}`} key={stage}>
                    <div className="funnel-column-track">
                      <div
                        className="funnel-column-fill"
                        style={{ height: `${currentFunnel.values[i]}%` }}
                      >
                        <b>
                          {currentFunnel.values[i]}
                          <small>%</small>
                        </b>
                      </div>
                    </div>
                    <span className="funnel-column-label">{stage}</span>
                  </div>
                ))}
              </div>
            </div>
            <aside className="funnel-insight">
              <span className="eyebrow">Полная оплата за 14 дней</span>
              <strong data-testid="conversion">
                {currentFunnel.values[3]}
                <span>%</span>
              </strong>
              <p>
                {funnel === 'warm'
                  ? 'Тёплым контактам нужен диалог и последовательное сопровождение.'
                  : 'Горячим заявкам нужна быстрая очередь с ответственным менеджером.'}
              </p>
              <small>
                Разные сегменты. Разница конверсий не доказывает влияние
                скорости ответа.
              </small>
            </aside>
          </div>
        </section>
        <StaffingCalculator />
        <section
          id="decision"
          className="section decision-section"
          aria-labelledby="decision-title"
        >
          <div className="decision-lead">
            <span className="eyebrow">Наше решение</span>
            <h2 id="decision-title">
              Свою команду –<br />
              <span>сначала в пилот.</span>
            </h2>
            <p>
              Забрать контроль над скоростью ответа.
              <br />
              Масштабировать после проверки.
            </p>
            <Recommendation compact />
          </div>
          <div className="steps">
            <article>
              <span className="step-number">01</span>
              <div>
                <h3>Закрыть вечер</h3>
                <p>
                  Перекрытие 18:30–22:30. Ответственный за горячие заявки и
                  измеримый SLA человеческого ответа.
                </p>
              </div>
            </article>
            <article>
              <span className="step-number">02</span>
              <div>
                <h3>Передавать поток постепенно</h3>
                <p>
                  10 человек при 5/2, до 12 с резервом 20%. Подрядчика сохранить
                  для подхвата.
                </p>
              </div>
            </article>
            <article>
              <span className="step-number">03</span>
              <div>
                <h3>Сравнить результат</h3>
                <p>
                  SLA, полные оплаты за 14 дней на сопоставимых когортах и
                  стоимость продажи. Затем решать о полном переходе.
                </p>
              </div>
            </article>
          </div>
          <div className="decision-footnote">
            <Info size={18} aria-hidden="true" />
            <p>
              Данных о зарплатах, комиссии подрядчика и марже нет. Экономическое
              преимущество собственного отдела пока не доказано.
            </p>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div>
          <a className="wordmark" href="#top">
            nova<span>skill</span>
          </a>
          <p>Учебный сценарий. Все данные вымышлены.</p>
        </div>
        <div className="footer-source">
          <span>Июнь – август 2026</span>
          <span>Условные CRM, телефония и платформа курса</span>
          <span>Время окон обработки – по условиям задания</span>
        </div>
        <a href="#top" className="back-top">
          К началу <ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </footer>
    </>
  )
}
