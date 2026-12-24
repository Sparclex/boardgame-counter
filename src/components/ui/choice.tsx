import { useId } from 'react'

interface ChoiceProps<Value extends string> {
  legend: string
  hideLegend?: boolean
  options: { value: Value; label: string }[]
  value: Value | null
  onChange: (value: Value) => void
  className?: string
}

/** Radiogruppe mit grossen Tippflächen. */
export function Choice<Value extends string>(props: ChoiceProps<Value>) {
  const { legend, hideLegend, options, value, onChange, className = 'grid-cols-2' } = props
  const name = useId()
  return (
    <fieldset className="min-w-0">
      <legend className={hideLegend ? 'sr-only' : 'mb-2 font-semibold'}>{legend}</legend>
      <div className={`grid gap-2 ${className}`}>
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-control bg-surface px-2 py-1 text-center font-medium [overflow-wrap:anywhere] has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
          >
            <input
              type="radio"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
