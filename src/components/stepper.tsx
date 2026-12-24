import { Minus, Plus } from 'lucide-react'
import { Button } from './ui/button'

interface StepperProps {
  label: string
  /** null: noch nichts eingegeben. Minus wählt dann min, Plus die 1. */
  value: number | null
  min?: number
  max: number
  onChange: (value: number) => void
}

export function Stepper({ label, value, min = 0, max, onChange }: StepperProps) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 items-center">
      <Button
        variant="outline"
        size="icon"
        aria-label={`${label}: weniger`}
        disabled={value !== null && value <= min}
        onClick={() => onChange(value === null ? min : value - 1)}
      >
        <Minus />
      </Button>
      <output className="w-11 text-center text-2xl font-bold tabular-nums" aria-label={label}>
        {value ?? '–'}
      </output>
      <Button
        variant="outline"
        size="icon"
        aria-label={`${label}: mehr`}
        disabled={value !== null && value >= max}
        onClick={() => onChange(value === null ? Math.min(1, max) : value + 1)}
      >
        <Plus />
      </Button>
    </div>
  )
}
