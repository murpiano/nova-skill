import { useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Headphones,
  Info,
  MessageCircle,
  Minus,
  Moon,
  Phone,
  Plus,
  TrendingUp,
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
          <span className="eyebrow">Модель команды</span>
          <h2 id="team-title">Сколько людей нужно на самом деле?</h2>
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
          <a href="#demand">Поток</a>
          <a href="#funnel">Воронка</a>
          <a href="#team">Команда</a>
        </nav>
        <span className="header-date">
          Июнь – август 2026 <span className="live-dot" aria-hidden="true" />
        </span>
      </header>
      <main id="report">
        <section
          id="top"
          className="hero section"
          aria-labelledby="report-title"
        >
          <div className="hero-content">
            <span className="eyebrow">
              <span className="tiny-rule" />
              Отчёт для коммерческого директора
            </span>
            <h1 id="report-title">
              Свой отдел продаж.
              <br />
              <span>Начать с пилота.</span>
            </h1>
            <p className="hero-description">
              Спрос почти удвоился. Скорость ответа отстаёт.
              <br className="desktop-break" /> Проверим, какой команде можно
              доверить следующий этап роста.
            </p>
            <Recommendation />
          </div>
          <aside className="hero-verdict">
            <div className="verdict-top">
              <span>Главное за 30 секунд</span>
              <ArrowUpRight size={22} aria-hidden="true" />
            </div>
            <p>
              Менять нужно
              <br />
              <strong>
                не только штат,
                <br />
                но и время работы.
              </strong>
            </p>
            <div className="verdict-bottom">
              <Moon size={21} aria-hidden="true" />
              <span>
                <b>64% контактов</b>
                <br />
                приходят с 18:30 до 22:30
              </span>
            </div>
            <div className="evening-orbit" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          </aside>
        </section>
        <section id="demand" className="section" aria-labelledby="demand-title">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Спрос и его ритм</span>
              <h2 id="demand-title">Поток растёт. Вечер решает.</h2>
            </div>
            <SegmentedControl
              label="Период наблюдения"
              value={month.id}
              onChange={(v) => setPeriod(periods.findIndex((p) => p.id === v))}
              options={periods.map((p) => ({ value: p.id, label: p.name }))}
            />
          </div>
          <div className="kpi-grid" aria-live="polite" aria-atomic="true">
            <div className="kpi">
              <div className="kpi-label">
                Тёплых контактов в день <Users size={17} aria-hidden="true" />
              </div>
              <strong data-testid="warm-kpi">{month.warm}</strong>
              <span className="kpi-foot">
                {month.name} 2026{' '}
                <span className="growth">
                  {period === 0
                    ? 'База сравнения'
                    : `+${format((month.warm / 92 - 1) * 100)}% к июню`}
                </span>
              </span>
            </div>
            <div className="kpi">
              <div className="kpi-label">
                Горячих заявок в день{' '}
                <TrendingUp size={17} aria-hidden="true" />
              </div>
              <strong data-testid="hot-kpi">{month.hot}</strong>
              <span className="kpi-foot">
                На 1 горячую{' '}
                <b>≈ {format(month.warm / month.hot, 1)} тёплого контакта</b>
              </span>
            </div>
            <div className="kpi">
              <div className="kpi-label">
                Первое касание <Clock3 size={17} aria-hidden="true" />
              </div>
              <strong className="time-kpi">
                8<small>ч</small>40<small>мин</small>
              </strong>
              <span className="kpi-foot">
                Медиана{' '}
                <span className="warning-text">Ответ приходит поздно</span>
              </span>
            </div>
          </div>
          <div className="demand-layout">
            <div className="card chart-card">
              <div className="card-heading">
                <h3>Среднесуточный поток</h3>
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
                Группы не складываем: их пересечение не задано.
              </p>
            </div>
            <aside className="peak-card">
              <div className="peak-heading">
                <span className="eyebrow">Во время живого запуска</span>
                <ArrowUpRight size={22} aria-hidden="true" />
              </div>
              <div className="peak-number">
                420<span>контактов в день в среднем</span>
              </div>
              <div className="peak-track" aria-hidden="true">
                <i />
              </div>
              <div className="peak-scale">
                <span>Средний запуск</span>
                <b>690 максимум</b>
              </div>
              <div className="peak-divider" />
              <div className="peak-facts">
                <div>
                  <strong>2 дня</strong>
                  <span>обычно длится пик</span>
                </div>
                <div>
                  <strong>86</strong>
                  <span>горячих заявок в пиковый день</span>
                </div>
              </div>
              <p>
                Пиковый день требует отдельного плана подхвата. Максимумы не
                обязательно совпадают по дате.
              </p>
            </aside>
          </div>
        </section>
        <section
          id="response"
          className="section response-section"
          aria-labelledby="response-title"
        >
          <div className="section-heading">
            <div>
              <span className="eyebrow">Текущее узкое место</span>
              <h2 id="response-title">Много действий. Мало быстрых ответов.</h2>
            </div>
            <span className="context-tag">Аутсорсинговая команда</span>
          </div>
          <div className="response-layout">
            <div className="response-main">
              <div className="response-stat">
                <strong>
                  6<span>%</span>
                </strong>
                <div>
                  <h3>получают ответ за 15 минут</h3>
                  <p>
                    За 3 рабочих часа – 34%. Это вложенные группы, не сумма.
                  </p>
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
              <div className="automation-note">
                <MessageCircle aria-hidden="true" />
                <p>
                  <b>65% входящих сообщений</b> сначала встречает только
                  автоматика. Человек подключается позже или не подключается.
                </p>
              </div>
            </div>
            <div className="activity card">
              <div className="activity-team">
                <Headphones size={22} aria-hidden="true" />
                <h3>
                  12 в штате <span>/ 9,2 в смене в среднем</span>
                </h3>
              </div>
              <dl>
                <div>
                  <dt>
                    <Phone size={15} aria-hidden="true" />
                    Попыток звонка
                  </dt>
                  <dd>96</dd>
                </div>
                <div>
                  <dt>
                    <MessageCircle size={15} aria-hidden="true" />
                    Сообщений
                  </dt>
                  <dd>118</dd>
                </div>
                <div>
                  <dt>
                    <Clock3 size={15} aria-hidden="true" />
                    Телефон с гудками
                  </dt>
                  <dd>128 мин</dd>
                </div>
                <div>
                  <dt>Зафиксированная активность</dt>
                  <dd>6,2 ч</dd>
                </div>
              </dl>
              <p>
                На одного менеджера в день. Активность не равна полезной работе,
                а действия – уникальным контактам.
              </p>
            </div>
          </div>
        </section>
        <section id="funnel" className="section" aria-labelledby="funnel-title">
          <div className="section-heading">
            <div>
              <span className="eyebrow">От интереса до оплаты</span>
              <h2 id="funnel-title">Горячим заявкам – приоритет.</h2>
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
          <div className="funnel-layout card">
            <div
              className="funnel-chart"
              role="group"
              aria-live="polite"
              aria-label={`Воронка: ${currentFunnel.name}`}
            >
              <span className="unit-label">Из 100 на входе</span>
              {stages.map((stage, i) => (
                <div className={`funnel-row funnel-stage-${i}`} key={stage}>
                  <div className="funnel-row-label">
                    <span>{stage}</span>
                    <b>
                      {currentFunnel.values[i]}
                      <small>%</small>
                    </b>
                  </div>
                  <div className="funnel-track">
                    <i style={{ width: `${currentFunnel.values[i]}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <aside className="funnel-insight">
              <span className="eyebrow">Полная оплата за 14 дней</span>
              <strong data-testid="conversion">
                {currentFunnel.values[3]}
                <span>%</span>
              </strong>
              <p>
                {funnel === 'warm'
                  ? 'У тёплого контакта впереди длинный путь. Нужны диалог и последовательное сопровождение.'
                  : 'У горячей заявки выше готовность купить. Выделите для неё быструю очередь с ответственным менеджером.'}
              </p>
              <div className="funnel-comparison">
                <span>
                  Тёплые <b>7%</b>
                </span>
                <ArrowRight size={17} aria-hidden="true" />
                <span>
                  Горячие <b>43%</b>
                </span>
              </div>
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
          <div className="section-heading">
            <div>
              <span className="eyebrow">Следующий шаг</span>
              <h2 id="decision-title">
                Перенести контроль внутрь.
                <br />
                Риск – оставить под контролем.
              </h2>
            </div>
            <Recommendation compact />
          </div>
          <div className="steps">
            <article>
              <span className="step-number">01</span>
              <h3>Настроить вечернее покрытие</h3>
              <p>
                Смены с перекрытием 18:30–22:30, ответственный за горячие заявки
                и измеримый SLA первого человеческого ответа.
              </p>
            </article>
            <article>
              <span className="step-number">02</span>
              <h3>Запустить свою команду</h3>
              <p>
                Ориентир – 10 человек при 5/2, до 12 с резервом 20%. Передавать
                поток постепенно, сохранив подхват подрядчика.
              </p>
            </article>
            <article>
              <span className="step-number">03</span>
              <h3>Проверить и масштабировать</h3>
              <p>
                Сравнить SLA, полные оплаты за 14 дней и стоимость продажи.
                Решение о полном переходе принять по результатам пилота.
              </p>
            </article>
          </div>
          <div className="decision-footnote">
            <Info size={17} aria-hidden="true" />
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
          <span>Время окон обработки указано по условиям задания</span>
        </div>
        <a href="#top" className="back-top">
          К началу <ArrowDown size={16} aria-hidden="true" />
        </a>
      </footer>
    </>
  )
}
