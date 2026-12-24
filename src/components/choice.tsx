import { Field, FieldLabel, FieldLegend, FieldSet } from './ui/field'
import { RadioGroup, RadioGroupItem } from './ui/radio-group'

interface ChoiceProps<Value extends string> {
  legend: string
  hideLegend?: boolean
  options: { value: Value; label: string }[]
  value: Value | null
  onChange: (value: Value) => void
}

/** Radiogruppe mit grossen Tippflächen. */
export function Choice<Value extends string>(props: ChoiceProps<Value>) {
  const { legend, hideLegend, options, value, onChange } = props
  return (
    <FieldSet className="min-w-0">
      <FieldLegend className={hideLegend ? 'sr-only' : undefined}>{legend}</FieldLegend>
      <RadioGroup
        aria-label={legend}
        className="grid-cols-2"
        value={value}
        onValueChange={(next) => onChange(next as Value)}
      >
        {options.map((option) => (
          <FieldLabel key={option.value} className="cursor-pointer justify-center bg-card text-base">
            <Field orientation="horizontal" className="min-h-12">
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option.label}</span>
              <RadioGroupItem value={option.value} aria-label={option.label} />
            </Field>
          </FieldLabel>
        ))}
      </RadioGroup>
    </FieldSet>
  )
}
