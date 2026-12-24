import { useState, type FormEvent } from 'react'
import { NameField, createPlayers, validateNames } from '../../components/player-names'
import { ActionBar } from '../../components/ui/action-bar'
import { Button } from '../../components/ui/button'
import { Problems } from '../../components/ui/problems'
import type { SetupProps } from '../../core/game'
import { MIN_PLAYERS, hasGhost, maxPlayers, type SkullKingConfig } from './rules'

export function Setup({ edition, onCreate }: SetupProps<SkullKingConfig>) {
  const config: SkullKingConfig = { highestCard: edition === '13' ? 13 : 14 }
  const [names, setNames] = useState(['', '', ''])
  const [problems, setProblems] = useState<string[]>([])

  function submit(event: FormEvent) {
    event.preventDefault()
    const found = validateNames(names)
    setProblems(found)
    if (found.length === 0) onCreate(createPlayers(names), config)
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-4">
      <div className="grid gap-3 rounded-2xl bg-surface p-4">
        {names.map((name, index) => (
          <div key={index} className="flex items-end gap-2">
            <NameField label={`Spieler ${index + 1}`} value={name} onChange={(value) => setNames(names.with(index, value))} />
            {names.length > MIN_PLAYERS && (
              <button
                type="button"
                className="size-12 rounded-xl border border-control text-xl"
                aria-label={`Spieler ${index + 1} entfernen`}
                onClick={() => setNames(names.toSpliced(index, 1))}
              >
                ✕
              </button>
            )}
          </div>
        ))}
        {names.length < maxPlayers(config) && (
          <Button variant="secondary" onClick={() => setNames([...names, ''])}>
            Spieler hinzufügen
          </Button>
        )}
      </div>
      {hasGhost(config, names.length) && <p className="text-muted">Graybeards Geist spielt eine dritte Hand.</p>}
      <ActionBar>
        <Problems items={problems} />
        <Button type="submit">Spiel starten</Button>
      </ActionBar>
    </form>
  )
}
