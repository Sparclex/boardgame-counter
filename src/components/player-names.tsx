import { useId } from 'react'
import { nameKey, type Player } from '../core/session'
import { Field, FieldLabel } from './ui/field'
import { Input } from './ui/input'
import { Toggle } from './ui/toggle'

const MAX_PLAYER_NAME_LENGTH = 20

export function NameField({
  label,
  value,
  maxLength = MAX_PLAYER_NAME_LENGTH,
  onChange,
}: {
  label: string
  value: string
  maxLength?: number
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
        maxLength={maxLength}
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="next"
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  )
}

interface KnownPlayersProps {
  known: string[]
  names: string[]
  /** Höchste Spielerzahl. */
  max: number
  onChange: (names: string[]) => void
}

/** Namen aus der Spielerverwaltung: Antippen füllt das nächste freie Feld, nochmals tippen leert es wieder. */
export function KnownPlayers({ known, names, max, onChange }: KnownPlayersProps) {
  if (known.length === 0) return null
  const keys = names.map(nameKey)
  const free = keys.indexOf('')
  function toggle(name: string) {
    const seat = keys.indexOf(nameKey(name))
    if (seat !== -1) onChange(names.with(seat, ''))
    else onChange(free === -1 ? [...names, name] : names.with(free, name))
  }
  return (
    <div role="group" aria-label="Bekannte Spieler" className="-mx-4 flex shrink-0 gap-2 overflow-x-auto px-4 py-1">
      {known.map((name) => {
        const pressed = keys.includes(nameKey(name))
        return (
          <Toggle
            key={name}
            variant="outline"
            className="shrink-0"
            pressed={pressed}
            disabled={!pressed && free === -1 && names.length >= max}
            onPressedChange={() => toggle(name)}
          >
            {name}
          </Toggle>
        )
      })}
    </div>
  )
}

export function validateNames(names: string[]): string[] {
  const trimmed = names.map(nameKey)
  if (trimmed.includes('')) return ['Bitte alle Namen eingeben.']
  if (new Set(trimmed).size !== trimmed.length) return ['Jeder Name darf nur einmal vorkommen.']
  return []
}

export function createPlayers(names: string[]): Player[] {
  return names.map((name) => ({ id: crypto.randomUUID(), name: name.trim() }))
}
