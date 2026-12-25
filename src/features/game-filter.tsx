import { Toggle } from '../components/ui/toggle'
import type { GameGroup } from '../core/open-session'

interface GameFilterProps {
  groups: GameGroup[]
  /** Leer heisst alle. */
  value: string
  onChange: (id: string) => void
}

export function GameFilter({ groups, value, onChange }: GameFilterProps) {
  return (
    <div role="group" aria-label="Spiel" className="flex flex-wrap gap-2">
      {[{ id: '', title: 'Alle' }, ...groups].map(({ id, title }) => (
        <Toggle
          key={id}
          variant="outline"
          className="max-w-full"
          pressed={value === id}
          onPressedChange={() => onChange(id)}
        >
          <span className="truncate">{title}</span>
        </Toggle>
      ))}
    </div>
  )
}
