import { useState, type FormEvent } from 'react'
import { ActionBar } from '../../components/action-bar'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader } from '../../components/ui/card'
import { Field, FieldLabel } from '../../components/ui/field'
import { Input } from '../../components/ui/input'
import { Problems } from '../../components/problems'
import { KnownPlayers, NameField, createPlayers, validateNames } from '../../components/player-names'
import type { SetupProps } from '../../core/game'
import { DEFAULT_TARGET, createInitialConfig, tichuConfigSchema, type TichuConfig } from './rules'

const TEAMS = [
  { label: 'Team A', seats: [0, 1] },
  { label: 'Team B', seats: [2, 3] },
]

export function Setup({ knownPlayers, onCreate }: SetupProps<TichuConfig>) {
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
      <KnownPlayers known={knownPlayers} names={names} max={names.length} onChange={setNames} />
      {TEAMS.map((team, teamIndex) => (
        <Card key={team.label} role="group" aria-label={team.label}>
          <CardHeader>
            <h2 className={`text-lg font-bold ${teamIndex === 0 ? 'text-team-a' : 'text-team-b'}`}>{team.label}</h2>
          </CardHeader>
          <CardContent className="flex gap-3">
            {team.seats.map((seat) => (
              <NameField
                key={seat}
                label={`Spieler ${seat + 1}`}
                value={names[seat] ?? ''}
                onChange={(name) => setNames(names.with(seat, name))}
              />
            ))}
          </CardContent>
        </Card>
      ))}
      <Field>
        <FieldLabel htmlFor="target-score">Zielwert</FieldLabel>
        <Input
          id="target-score"
          className="max-w-40 tabular-nums"
          inputMode="numeric"
          value={target}
          onChange={(event) => setTarget(event.target.value.trim())}
        />
      </Field>
      <ActionBar>
        <Problems items={problems} />
        <Button type="submit">Spiel starten</Button>
      </ActionBar>
    </form>
  )
}
