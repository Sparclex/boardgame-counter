import { useId } from 'react'
import type { Player } from '../core/session'
import { Field, FieldLabel } from './ui/field'
import { Input } from './ui/input'

const MAX_LENGTH = 20

export function NameField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const id = useId()
  return (
    <Field className="min-w-0 flex-1">
      <FieldLabel htmlFor={id} className="text-muted-foreground">
        {label}
      </FieldLabel>
      <Input
        id={id}
        value={value}
        maxLength={MAX_LENGTH}
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="next"
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  )
}

export function validateNames(names: string[]): string[] {
  const trimmed = names.map((name) => name.trim().toLocaleLowerCase('de'))
  if (trimmed.includes('')) return ['Bitte alle Namen eingeben.']
  if (new Set(trimmed).size !== trimmed.length) return ['Jeder Name darf nur einmal vorkommen.']
  return []
}

export function createPlayers(names: string[]): Player[] {
  return names.map((name) => ({ id: crypto.randomUUID(), name: name.trim() }))
}
