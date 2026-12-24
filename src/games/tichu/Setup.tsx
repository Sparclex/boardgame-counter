import { useState, type FormEvent } from 'react'
import { ActionBar } from '../../components/ui/action-bar'
import { Button } from '../../components/ui/button'
import { Problems } from '../../components/ui/problems'
import { NameField, createPlayers, validateNames } from '../../components/player-names'
import type { SetupProps } from '../../core/game'
import { DEFAULT_TARGET, createInitialConfig, tichuConfigSchema, type TichuConfig } from './rules'

const TEAMS = [
  { label: 'Team A', seats: [0, 1] },
  { label: 'Team B', seats: [2, 3] },
]

export function Setup({ onCreate }: SetupProps<TichuConfig>) {
  const [names, setNames] = useState(['', '', '', ''])
  const [target, setTarget] = useState(String(DEFAULT_TARGET))
  const [problems, setProblems] = useState<string[]>([])

  function submit(event: FormEvent) {
    event.preventDefault()
    const targetScore = tichuConfigSchema.shape.targetScore.safeParse(target === '' ? undefined : Number(target))
    const found = validateNames(names)
    if (!targetScore.success) found.push('Zielwert: 100 bis 10000 in 5er-Schritten.')
    setProblems(found)
    if (found.length > 0 || !targetScore.success) return
    const players = createPlayers(names)
    onCreate(players, { ...createInitialConfig(players), targetScore: targetScore.data })
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col gap-5">
      {TEAMS.map((team, teamIndex) => (
        <fieldset key={team.label} className="rounded-2xl bg-surface p-4">
          <legend className={`float-left mb-3 text-lg font-bold ${teamIndex === 0 ? 'text-team-a' : 'text-team-b'}`}>
            {team.label}
          </legend>
          <div className="clear-both flex gap-3">
            {team.seats.map((seat) => (
              <NameField
                key={seat}
                label={`Spieler ${seat + 1}`}
                value={names[seat] ?? ''}
                onChange={(name) => setNames(names.with(seat, name))}
              />
            ))}
          </div>
        </fieldset>
      ))}
      <label className="block">
        <span className="mb-1 block font-semibold">Zielwert</span>
        <input
          className="min-h-12 w-40 rounded-xl border border-control bg-surface px-3 text-lg tabular-nums"
          inputMode="numeric"
          value={target}
          onChange={(event) => setTarget(event.target.value.trim())}
        />
      </label>
      <ActionBar>
        <Problems items={problems} />
        <Button type="submit">Spiel starten</Button>
      </ActionBar>
    </form>
  )
}
