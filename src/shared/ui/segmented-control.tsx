import { useId } from 'react'

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  className = '',
}: {
  value: T
  onChange: (value: T) => void
  options: readonly { value: T; label: string }[]
  label: string
  className?: string
}) {
  const name = useId()
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`segment native-segment ${className}`}
    >
      {options.map((option) => (
        <label
          key={option.value}
          data-slot="toggle-group-item"
          data-state={value === option.value ? 'on' : 'off'}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}
