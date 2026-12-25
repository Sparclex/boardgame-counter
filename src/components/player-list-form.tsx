import { X } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import type { Player } from '../core/session'
import { ActionBar } from './action-bar'
import { KnownPlayers, NameField, createPlayers, validateNames } from './player-names'
import { Problems } from './problems'
import { Button } from './ui/button'
import { Card, CardContent } from './ui/card'

interface PlayerListFormProps {
  min: number
  max: number
  knownPlayers: string[]
  /** Weitere Angaben zum Spiel, über der Spielerliste. */
  children?: ReactNode
  /** Fehlermeldungen zu `children`. */
  validate?: () => string[]
  /** Hinweis unter der Liste. */
  note?: (playerCount: number) => ReactNode
  onSubmit: (players: Player[]) => void
}

/** Spielstart für Spiele mit Einzelwertung und wählbarer Spielerzahl. Beginnt mit drei Feldern. */
export function PlayerListForm(props: PlayerListFormProps) {
  const { min, max, knownPlayers, children, validate, note, onSubmit } = props
  const [names, setNames] = useState(['', '', ''])
  const [problems, setProblems] = useState<string[]>([])

  function submit(event: FormEvent) {
    event.preventDefault()
    const found = [...(validate?.() ?? []), ...validateNames(names)]
    setProblems(found)
    if (found.length === 0) onSubmit(createPlayers(names))
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      {children}
      <KnownPlayers known={knownPlayers} names={names} max={max} onChange={setNames} />
      <Card>
        <CardContent className="grid gap-3">
          {names.map((name, index) => (
            <div key={index} className="flex items-end gap-2">
              <NameField
                label={`Spieler ${index + 1}`}
                value={name}
                onChange={(value) => setNames(names.with(index, value))}
              />
              {names.length > min && (
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={`Spieler ${index + 1} entfernen`}
                  onClick={() => setNames(names.toSpliced(index, 1))}
                >
                  <X />
                </Button>
              )}
            </div>
          ))}
          {names.length < max && (
            <Button variant="outline" onClick={() => setNames([...names, ''])}>
              Spieler hinzufügen
            </Button>
          )}
        </CardContent>
      </Card>
      {note?.(names.length)}
      <ActionBar>
        <Problems items={problems} />
        <Button type="submit">Spiel starten</Button>
      </ActionBar>
    </form>
  )
}
