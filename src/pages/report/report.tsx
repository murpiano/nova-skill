import { useState } from 'react'
import { ArrowRight, ArrowUpRight, Minus, Plus } from 'lucide-react'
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
import { FocusReport, FocusSection } from './focus-section'

const statusNames = { deficit: 'Дефицит', balance: 'Баланс', reserve: 'Резерв' }

function ContactGrid({
  value,
  className = '',
}: {
  value: number
  className?: string
}) {
  return (
    <div className={`contact-grid ${className}`} aria-hidden="true">
      {Array.from({ length: 100 }, (_, index) => (
        <span key={index} data-active={index < value} />
      ))}
    </div>
  )
}

function EveningInsight() {
  return (
    <figure className="evening-insight" aria-labelledby="evening-caption">
      <figcaption id="evening-caption">Вечерний поток</figcaption>
      <div className="evening-stat">
        <strong>
          64<span>%</span>
        </strong>
        <span>
          всех контактов
          <br />
          приходят вечером
        </span>
      </div>
      <ContactGrid value={64} />
      <div className="evening-legend">
        <span>
          <i />
          18:30–22:30
        </span>
        <span>1 ячейка = 1%</span>
      </div>
    </figure>
  )
}

function Recommendation() {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="lg"
          className="recommend-button"
          onClick={() => setOpen(true)}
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
          <Button size="lg" onClick={() => setOpen(false)}>
            Вернуться к отчёту
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  )
}

function Demand() {
  const [period, setPeriod] = useState('august')
  const month = periods.find((item) => item.id === period)!
  return (
    <FocusSection
      id="demand"
      className="analysis-section"
      label={`Динамика спроса / ${month.name}`}
      title="Спрос растёт."
      summary={
        <>
          <span data-testid="summary-warm">{month.warm}</span>
          <small>
            тёплых / <span data-testid="summary-hot">{month.hot}</span> горячих
            в день
          </small>
        </>
      }
    >
      <div className="demand-controls">
        <span className="change-label">
          {month.id === 'june'
            ? 'Базовый месяц'
            : `+${format((month.warm / periods[0].warm - 1) * 100)}% к июню`}
        </span>
        <SegmentedControl
          label="Период наблюдения"
          value={period}
          onChange={setPeriod}
          options={periods.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
        />
      </div>
      <dl className="demand-kpis" aria-live="polite" aria-atomic="true">
        <div>
          <dd data-testid="warm-kpi">{month.warm}</dd>
          <dt>тёплых контактов в день</dt>
        </div>
        <div>
          <dd data-testid="hot-kpi">{month.hot}</dd>
          <dt>горячих заявок в день</dt>
        </div>
      </dl>
      <div
        className="demand-chart"
        role="group"
        aria-label="Среднесуточный поток по месяцам"
      >
        {periods.map((item) => (
          <button
            key={item.id}
            className={`demand-row ${period === item.id ? 'selected' : ''}`}
            onClick={() => setPeriod(item.id)}
            aria-pressed={period === item.id}
            aria-label={`${item.name}: ${item.warm} тёплых контактов, ${item.hot} горячих заявок в день`}
          >
            <span className="month-value">{item.warm}</span>
            <span className="demand-track" aria-hidden="true">
              <span style={{ height: `${item.warm / 2}%` }} />
            </span>
            <span className="month-label">{item.name}</span>
          </button>
        ))}
      </div>
      <p className="chart-caption">
        Тёплые контакты в день. Тёплую и горячую группы не суммируем: их
        пересечение неизвестно.
      </p>
      <details className="disclosure">
        <summary>
          Нагрузка в дни запуска <Plus size={16} aria-hidden="true" />
        </summary>
        <div>
          <p>
            В среднем 420 новых контактов в день, максимум 690. Пик горячих
            заявок – 86 за день. Пиковая нагрузка обычно длится 2 дня.
          </p>
          <p>
            Пики могут относиться к разным дням. В августе на горячую заявку
            приходится около 9,8 тёплого контакта.
          </p>
        </div>
      </details>
    </FocusSection>
  )
}

function Response() {
  return (
    <FocusSection
      id="response"
      className="analysis-section response-section"
      label="Скорость ответа"
      title="Контакты ждут."
      summary={
        <>
          <span>8 ч 40 мин</span>
          <small>медиана первого касания</small>
        </>
      }
    >
      <div className="response-lead">
        <strong>
          8 <small>ч</small> 40 <small>мин</small>
        </strong>
        <span>медиана первого касания</span>
      </div>
      <div className="response-bars">
        <div>
          <span>Ответ за 15 минут</span>
          <strong>6%</strong>
          <i aria-hidden="true">
            <i style={{ width: '6%' }} />
          </i>
        </div>
        <div>
          <span>За 3 рабочих часа</span>
          <strong>34%</strong>
          <i aria-hidden="true">
            <i style={{ width: '34%' }} />
          </i>
        </div>
      </div>
      <p className="chart-caption">
        Ответы за 15 минут входят в долю ответов за 3 часа.
      </p>
      <p className="response-takeaway">
        В пилоте измеряем время до ответа <b>человека</b>. На 65% сообщений
        сначала отвечает автоматика.
      </p>
      <details className="disclosure">
        <summary>
          Показатели подрядчика <Plus size={16} aria-hidden="true" />
        </summary>
        <div>
          <p>
            В штате 12 менеджеров, в смене в среднем 9,2. На 65% входящих
            сообщений сначала отвечает автоматика. Человек подключается позже
            или не подключается.
          </p>
          <dl className="contractor-data">
            <div>
              <dt>Попыток звонка / день</dt>
              <dd>96</dd>
            </div>
            <div>
              <dt>Сообщений / день</dt>
              <dd>118</dd>
            </div>
            <div>
              <dt>Телефон с гудками / день</dt>
              <dd>128 мин</dd>
            </div>
            <div>
              <dt>Активность / день</dt>
              <dd>6,2 ч</dd>
            </div>
          </dl>
          <p>
            Показатели на одного менеджера. Активность не равна полезной работе,
            действия не равны уникальным контактам.
          </p>
        </div>
      </details>
    </FocusSection>
  )
}

function Funnel() {
  const [funnel, setFunnel] = useState<'warm' | 'hot'>('hot')
  const current = funnels[funnel]
  return (
    <FocusSection
      id="funnel"
      className="section funnel-section"
      label="Приоритет пилота"
      title="Горячие заявки – первый приоритет"
      summary={
        <>
          <span>{current.values[3]}%</span>
          <small>
            {current.name.toLowerCase()}
            <br />
            полных оплат за 14 дней
          </small>
        </>
      }
    >
      <div className="section-heading">
        <div>
          <p>
            Путь от обращения до полной оплаты за 14 дней. Каждый сегмент
            начинается со 100 контактов.
          </p>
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
      <div className="funnel-layout">
        <div
          className="funnel-chart"
          role="group"
          aria-live="polite"
          aria-label={`Воронка: ${current.name}`}
        >
          {stages.map((stage, index) => (
            <div
              className={`funnel-row ${index === 3 ? 'payment-row' : ''}`}
              key={stage}
            >
              <span>{stage}</span>
              <div className="funnel-track" aria-hidden="true">
                <i style={{ width: `${current.values[index]}%` }} />
              </div>
              <b>{current.values[index]}</b>
            </div>
          ))}
        </div>
        <aside className="funnel-result">
          <strong data-testid="conversion">{current.values[3]}%</strong>
          <span>полностью оплатили</span>
          <p>
            {funnel === 'hot'
              ? 'Горячие заявки уже ближе к покупке. В пилоте выделите им ответственного менеджера.'
              : 'Тёплым контактам нужен диалог и последовательное сопровождение.'}
          </p>
        </aside>
      </div>
      <p className="chart-caption">
        Это разные сегменты. Разница конверсий не доказывает влияние скорости
        ответа.
      </p>
    </FocusSection>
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
    <FocusSection
      id="team"
      className="section staffing-section"
      label="Модель команды"
      title="Посчитаем людей."
      summary={
        <>
          <span>
            {result.baseHeadcount}–{result.reserveHeadcount}
          </span>
          <small>штат для полного покрытия</small>
        </>
      }
    >
      <div className="section-heading">
        <div>
          <p>
            Модель полного покрытия: 48 часов работы в день, 7 полезных часов на
            человека. Размер пилота определяем отдельно.
          </p>
        </div>
      </div>
      <div className="staffing-layout">
        <div className="calculator">
          <div className="calculator-heading">
            <h3>Проверьте размер смены</h3>
            <span
              className={`status status-${result.status}`}
              data-testid="status"
            >
              {statusNames[result.status]}
            </span>
          </div>
          <div className="manager-control">
            <span>Менеджеров в смене</span>
            <div>
              <Button
                variant="outline"
                size="icon-lg"
                aria-label="Уменьшить число менеджеров"
                disabled={managers === 3}
                onClick={() => setManagers(managers - 1)}
              >
                <Minus />
              </Button>
              <output data-testid="manager-count" aria-label="Число менеджеров">
                {managers}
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
          </div>
          <Slider
            min={3}
            max={12}
            step={1}
            value={[managers]}
            onValueChange={(value) => setManagers(value[0])}
            aria-label="Менеджеров в смене"
          />
          <div className="range-labels" aria-hidden="true">
            <span>3 человека</span>
            <span>12 человек</span>
          </div>
          <div className="workload" aria-live="polite" aria-atomic="true">
            <div>
              <span>Нагрузка на человека</span>
              <strong data-testid="hours">
                {format(result.hoursPerManager, 1)} ч / день
              </strong>
            </div>
            <div>
              <span>Загрузка мощности</span>
              <strong>{format(result.utilization)}%</strong>
            </div>
          </div>
          <p
            className={`capacity-message capacity-${result.status}`}
            data-testid="capacity-message"
          >
            {result.margin < 0
              ? `Не хватает ${format(-result.margin)} ч мощности в день.`
              : `Доступно ${result.capacity} ч при потребности 48 ч. Запас ${result.margin} ч.`}
          </p>
        </div>
        <div className="staff-plan">
          <h3>Штат для минимальной смены из 7</h3>
          <p className="plan-caption">Ежедневное покрытие, 7 дней в неделю.</p>
          <div className="plan-control">
            <span>График сотрудника</span>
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
          <div className="plan-control">
            <span>Дополнительный резерв</span>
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
          <p className="chart-caption">
            Штат рассчитан для минимальных 7 в смене и не меняется от пробного
            значения слайдера.
          </p>
        </div>
      </div>
      <details className="disclosure method">
        <summary>
          Как устроен расчёт <Plus size={16} aria-hidden="true" />
        </summary>
        <div>
          <p>
            Смена: ⌈48 ÷ 7⌉ = <b>7 менеджеров</b>. Штат: ⌈7 × 7 ÷{' '}
            {schedule === 'five' ? 5 : 6}⌉ ={' '}
            <b>{result.baseHeadcount} человек</b>. С резервом: ⌈7 × 7 ÷{' '}
            {schedule === 'five' ? 5 : 6} × {format(1 + Number(extra) / 100, 1)}
            ⌉ = <b>{result.reserveHeadcount} человек</b>.
          </p>
          <p>
            Сначала округляем смену, затем штат. Резерв – дополнительные смены,
            а не процент отсутствующих. В условиях приведены 6 смен и отдельно
            запрошен график 5/2, поэтому доступны оба.
          </p>
          <p>
            48 ч работы в день и 7 полезных часов на человека – допущения
            задания. Они не зависят от выбранного месяца. Расчёт не определяет
            размер вечерней смены и не гарантирует покрытие запуска с 690
            контактами.
          </p>
        </div>
      </details>
    </FocusSection>
  )
}

export function Report() {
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
      <main id="report">
        <section id="top" className="hero" aria-labelledby="report-title">
          <div className="hero-layout">
            <div className="hero-content">
              <span className="hero-kicker">
                <span />
                Рекомендация: начать с пилота
              </span>
              <h1 id="report-title">
                Свой отдел.
                <br />
                Начать <span>с вечера.</span>
              </h1>
              <p>
                Запустить пилот на вечернем потоке и горячих заявках. Сравнить
                скорость ответа, оплаты и стоимость продажи.
              </p>
              <Recommendation />
              <a className="hero-secondary" href="#demand">
                На чём основано решение <span aria-hidden="true">↓</span>
              </a>
            </div>
            <EveningInsight />
          </div>
        </section>
        <FocusReport>
          <div className="analysis-grid">
            <Demand />
            <Response />
          </div>
          <Funnel />
          <StaffingCalculator />
          <FocusSection
            id="decision"
            className="section decision-section"
            label="Следующий шаг"
            title="Что проверить в пилоте"
            summary={
              <>
                <span>3 шага</span>
                <small>до решения о переходе</small>
              </>
            }
          >
            <div>
              <p>
                Подрядчик остаётся на подхвате, пока своя команда проходит
                проверку.
              </p>
            </div>
            <ol className="decision-steps">
              <li>
                <span>01</span>
                <div>
                  <h3>Закрыть вечер</h3>
                  <p>
                    18:30–22:30. Согласовать срок ответа человека и выделить
                    горячие заявки в отдельную очередь.
                  </p>
                </div>
              </li>
              <li>
                <span>02</span>
                <div>
                  <h3>Сравнить результат</h3>
                  <p>
                    Скорость ответа, оплаты за 14 дней и стоимость продажи на
                    сопоставимых когортах.
                  </p>
                </div>
              </li>
              <li>
                <span>03</span>
                <div>
                  <h3>Принять решение</h3>
                  <p>
                    Расширять свою команду после подтверждения качества и
                    экономической выгоды.
                  </p>
                </div>
              </li>
            </ol>
            <p className="decision-note">
              Экономическая выгода пока не доказана: в данных нет зарплат,
              комиссии подрядчика и маржи.
            </p>
          </FocusSection>
        </FocusReport>
      </main>
      <footer className="site-footer">
        <span className="footer-wordmark">novaskill</span>
        <span>Июнь–август 2026. Учебный сценарий. Данные вымышлены.</span>
        <span>Источники: условные CRM, телефония и платформа курса.</span>
        <a href="#top">К началу ↑</a>
      </footer>
    </>
  )
}
