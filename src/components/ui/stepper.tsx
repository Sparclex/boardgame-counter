interface StepperProps {
  label: string
  /** null: noch nichts eingegeben. Minus wählt dann min, Plus die 1. */
  value: number | null
  min?: number
  max: number
  onChange: (value: number) => void
}

const BUTTON =
  'grid size-12 place-items-center rounded-xl border border-control bg-surface text-2xl font-semibold leading-none active:bg-line disabled:border-line disabled:text-muted'

export function Stepper({ label, value, min = 0, max, onChange }: StepperProps) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center">
      <button
        type="button"
        className={BUTTON}
        aria-label={`${label}: weniger`}
        disabled={value !== null && value <= min}
        onClick={() => onChange(value === null ? min : value - 1)}
      >
        −
      </button>
      <output className="w-11 text-center text-2xl font-bold tabular-nums" aria-label={label}>
        {value ?? '–'}
      </output>
      <button
        type="button"
        className={BUTTON}
        aria-label={`${label}: mehr`}
        disabled={value !== null && value >= max}
        onClick={() => onChange(value === null ? Math.min(1, max) : value + 1)}
      >
        +
      </button>
    </div>
  )
}
