import { useEffect, useState } from 'react'
import { z } from 'zod'
import { formatDelta, formatPoints } from '../../components/format'
import { ActionBar } from '../../components/action-bar'
import { Button } from '../../components/ui/button'
import { Card, CardContent } from '../../components/ui/card'
import { Slider } from '../../components/ui/slider'
import { Toggle } from '../../components/ui/toggle'
import { Choice } from '../../components/choice'
import { Problems } from '../../components/problems'
import type { RoundEntryProps } from '../../core/game'
import {
  callSchema,
  getParties,
  scoreRound,
  teamOf,
  validateRound,
  type Call,
  type TichuConfig,
  type TichuRound,
} from './rules'

const draftSchema = z.object({
  calls: z.record(z.string(), callSchema),
  firstOut: z.string().nullable(),
  kind: z.enum(['cards', 'double']),
  teamACardPoints: z.number().nullable(),
})
type Draft = z.infer<typeof draftSchema>

const CALLS: { value: Call; label: string }[] = [
  { value: 'small', label: 'Tichu' },
  { value: 'grand', label: 'Grosses' },
]

/** Drei Knöpfe je Spieler müssen auch auf 320 px in eine Zeile passen. */
const TOGGLE = 'px-2 text-sm min-[400px]:px-3 min-[400px]:text-base'

type Props = RoundEntryProps<TichuConfig, TichuRound>

function initialDraft({ round, draft, players }: Props): Draft {
  if (round) return { ...round, teamACardPoints: round.kind === 'cards' ? round.teamACardPoints : null }
  const saved = draftSchema.safeParse(draft)
  if (saved.success) return saved.data
  return {
    calls: Object.fromEntries(players.map((player) => [player.id, 'none'])),
    firstOut: null,
    kind: 'cards',
    teamACardPoints: null,
  }
}

function toRound({ calls, firstOut, kind, teamACardPoints }: Draft): TichuRound | string {
  if (firstOut === null) return 'Bitte den Sieger der Runde wählen.'
  if (kind === 'double') return { kind, calls, firstOut }
  if (teamACardPoints === null) return 'Bitte die Kartenpunkte eingeben.'
  return { kind, calls, firstOut, teamACardPoints }
}

export function RoundEntry(props: Props) {
  const { config, players, roundIndex, onDraftChange, onSave } = props
  const context = { config, players }
  const [draft, setDraft] = useState(() => initialDraft(props))
  const [problems, setProblems] = useState<string[]>([])
  const update = (change: Partial<Draft>) => setDraft({ ...draft, ...change })

  useEffect(() => {
    onDraftChange(draft)
  }, [draft, onDraftChange])

  const round = toRound(draft)
  const scores = typeof round === 'string' ? null : scoreRound(round, roundIndex, context)
  const parties = getParties(context)
  const teamLabel = (team: string) => parties.find((party) => party.id === team)?.label ?? ''
  const cardPoints = draft.teamACardPoints

  function save() {
    const found = typeof round === 'string' ? [round] : validateRound(round, roundIndex, context)
    setProblems(found)
    if (found.length === 0 && typeof round !== 'string') onSave(round)
  }

  const preview = (team: 'A' | 'B') => (
    <p
      aria-live="polite"
      className={`text-center text-xl font-bold tabular-nums ${team === 'A' ? 'text-team-a' : 'text-team-b'}`}
    >
      <span className="sr-only">Diese Runde für {teamLabel(team)}: </span>
      <span data-testid={`preview-${team}`}>{scores ? formatDelta(scores[team]) : '–'}</span>
    </p>
  )

  return (
    <div className="flex flex-1 flex-col gap-3">
      <ul className="grid grid-cols-1 gap-1.5">
        {players.map((player) => {
          const call = draft.calls[player.id] ?? 'none'
          return (
            <li key={player.id} className="grid grid-cols-[minmax(0,1fr)_repeat(3,auto)] items-center gap-1.5">
              <span
                className={`truncate font-semibold ${teamOf(player.id, config) === 'A' ? 'text-team-a' : 'text-team-b'}`}
              >
                {player.name}
              </span>
              {CALLS.map(({ value, label }) => (
                <Toggle
                  key={value}
                  variant="outline"
                  className={TOGGLE}
                  aria-label={`${player.name}: ${label}`}
                  pressed={call === value}
                  // Nochmals tippen nimmt die Ansage zurück.
                  onPressedChange={(pressed) =>
                    update({ calls: { ...draft.calls, [player.id]: pressed ? value : 'none' } })
                  }
                >
                  {label}
                </Toggle>
              ))}
              <Toggle
                variant="outline"
                className={TOGGLE}
                aria-label={`${player.name}: Sieger`}
                pressed={draft.firstOut === player.id}
                onPressedChange={() => update({ firstOut: player.id })}
              >
                Sieger
              </Toggle>
            </li>
          )
        })}
      </ul>

      <Choice
        legend="Ausgang"
        hideLegend
        options={[
          { value: 'cards', label: 'Karten zählen' },
          { value: 'double', label: 'Doppelsieg' },
        ]}
        value={draft.kind}
        onChange={(kind) => update({ kind })}
      />

      {draft.kind === 'cards' && (
        <Card size="sm" role="region" aria-label="Kartenpunkte">
          <CardContent>
            <div className="flex items-center justify-between gap-2 text-3xl font-bold tabular-nums">
              <Button
                variant="outline"
                className="text-base"
                aria-label={`+5 Punkte für ${teamLabel('A')}`}
                onClick={() => update({ teamACardPoints: Math.min(125, (cardPoints ?? 45) + 5) })}
              >
                +5
              </Button>
              <span className="text-team-a">{cardPoints === null ? '–' : formatPoints(cardPoints)}</span>
              <span className="text-muted-foreground">:</span>
              <span className="text-team-b">{cardPoints === null ? '–' : formatPoints(100 - cardPoints)}</span>
              <Button
                variant="outline"
                className="text-base"
                aria-label={`+5 Punkte für ${teamLabel('B')}`}
                onClick={() => update({ teamACardPoints: Math.max(-25, (cardPoints ?? 55) - 5) })}
              >
                +5
              </Button>
            </div>
            <Slider
              thumbLabel={`Kartenpunkte ${teamLabel('A')}`}
              thumbValueText={cardPoints === null ? 'nicht eingegeben' : `${cardPoints} zu ${100 - cardPoints}`}
              min={-25}
              max={125}
              step={5}
              value={[cardPoints ?? 50]}
              onValueChange={(value) => update({ teamACardPoints: Array.isArray(value) ? value[0] : value })}
            />
          </CardContent>
        </Card>
      )}

      <ActionBar>
        <Problems items={problems} />
        <div className="grid grid-cols-[3.75rem_minmax(0,1fr)_3.75rem] items-center gap-1">
          {preview('A')}
          <Button className="whitespace-nowrap" onClick={save}>
            Runde speichern
          </Button>
          {preview('B')}
        </div>
      </ActionBar>
    </div>
  )
}
