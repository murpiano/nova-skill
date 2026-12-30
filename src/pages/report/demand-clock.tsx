import { useState } from 'react'
import { SegmentedControl } from '@/shared/ui/segmented-control'

const point = (hour: number, radius: number) => {
  const angle = (hour / 24) * Math.PI * 2 - Math.PI / 2
  return [260 + radius * Math.cos(angle), 260 + radius * Math.sin(angle)]
}

export function DemandClock() {
  const [window, setWindow] = useState<'evening' | 'rest'>('evening')
  const evening = window === 'evening'
  const start = point(evening ? 18.5 : 22.5, 202)
  const end = point(evening ? 22.5 : 18.5, 202)
  const arc = `M ${start.join(' ')} A 202 202 0 ${evening ? 0 : 1} 1 ${end.join(' ')}`

  return (
    <figure className="demand-clock">
      <div className="clock-object">
        <svg viewBox="0 0 520 520" aria-hidden="true" className="clock-face">
          <circle cx="260" cy="260" r="256" className="clock-body" />
          <circle cx="260" cy="260" r="202" className="clock-track" />
          <path d={arc} className="clock-window" />
          {Array.from({ length: 96 }, (_, i) => {
            const a = point(i / 4, i % 4 === 0 ? 231 : 236)
            const b = point(i / 4, 242)
            return (
              <line
                key={i}
                x1={a[0]}
                y1={a[1]}
                x2={b[0]}
                y2={b[1]}
                className={i % 4 === 0 ? 'clock-tick hour' : 'clock-tick'}
              />
            )
          })}
          {[0, 6, 12, 18].map((hour) => {
            const [x, y] = point(hour, 169)
            return (
              <text
                key={hour}
                x={x}
                y={y}
                className="clock-hour"
                dominantBaseline="central"
                textAnchor="middle"
              >
                {String(hour).padStart(2, '0')}
              </text>
            )
          })}
        </svg>
        <div className="clock-readout" aria-live="polite" aria-atomic="true">
          <span className="clock-period">
            {evening ? '18:30–22:30' : '22:30–18:30'}
          </span>
          <strong data-testid="clock-share">
            {evening ? '64' : '36'}
            <span>%</span>
          </strong>
          <span>
            всех обращений
            <br />
            {evening ? 'за 4 часа' : 'за остальные 20 часов'}
          </span>
        </div>
        <span className="clock-tab" aria-hidden="true">
          24 ч
        </span>
      </div>
      <figcaption>
        <SegmentedControl
          label="Окно обращений"
          value={window}
          onChange={setWindow}
          options={[
            { value: 'evening', label: 'Вечерние 4 часа' },
            { value: 'rest', label: 'Остальное время' },
          ]}
        />
        <p>Длина дуги – время. Число внутри – доля обращений.</p>
      </figcaption>
    </figure>
  )
}
