import type { Player } from '../core/session'

const MAX_LENGTH = 20

export function NameField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block min-w-0 flex-1">
      <span className="mb-1 block text-sm font-medium text-muted">{label}</span>
      <input
        className="min-h-12 w-full rounded-xl border border-control bg-surface px-3 text-lg"
        value={value}
        maxLength={MAX_LENGTH}
        autoComplete="off"
        autoCapitalize="words"
        enterKeyHint="next"
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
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
