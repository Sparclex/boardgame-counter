import { useEffect, useState } from 'react'
import { z } from 'zod'
import { formatDelta, formatPoints } from '../../components/format'
import { ActionBar } from '../../components/ui/action-bar'
import { Button } from '../../components/ui/button'
import { Choice } from '../../components/ui/choice'
import { Problems } from '../../components/ui/problems'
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
  { value: 'none', label: 'Keine' },
  { value: 'small', label: 'Tichu' },
  { value: 'grand', label: 'Grosses' },
]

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
  if (firstOut === null) return 'Wer war zuerst fertig?'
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

  return (
    <div className="flex flex-1 flex-col gap-5">
      <section>
        <h2 className="mb-2 font-semibold">Ansagen</h2>
        <div className="grid gap-2">
          {players.map((player) => (
            <div key={player.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] items-center gap-3">
              <span className={`truncate font-semibold ${teamOf(player.id, config) === 'A' ? 'text-team-a' : 'text-team-b'}`}>
                {player.name}
              </span>
              <Choice
                legend={`Ansage ${player.name}`}
                hideLegend
                className="grid-cols-3"
                options={CALLS}
                value={draft.calls[player.id] ?? 'none'}
                onChange={(call) => update({ calls: { ...draft.calls, [player.id]: call } })}
              />
            </div>
          ))}
        </div>
      </section>

      <Choice
        legend="Zuerst fertig"
        options={players.map((player) => ({ value: player.id, label: player.name }))}
        value={draft.firstOut}
        onChange={(firstOut) => update({ firstOut })}
      />

      <Choice
        legend="Ausgang"
        options={[
          { value: 'cards', label: 'Karten zählen' },
          { value: 'double', label: 'Doppelsieg' },
        ]}
        value={draft.kind}
        onChange={(kind) => update({ kind })}
      />

      {draft.kind === 'cards' && (
        <section>
          <h2 className="mb-2 font-semibold">Kartenpunkte</h2>
          <div className="rounded-2xl bg-surface p-4">
            <div className="flex justify-between gap-4 text-4xl font-bold tabular-nums">
              <span className="text-team-a">{cardPoints === null ? '–' : formatPoints(cardPoints)}</span>
              <span className="text-team-b">{cardPoints === null ? '–' : formatPoints(100 - cardPoints)}</span>
            </div>
            <div className="flex justify-between gap-4 text-sm text-muted">
              <span className="truncate">{teamLabel('A')}</span>
              <span className="truncate">{teamLabel('B')}</span>
            </div>
            <input
              type="range"
              className="mt-2 h-12 w-full accent-primary"
              aria-label={`Kartenpunkte ${teamLabel('A')}`}
              aria-valuetext={cardPoints === null ? 'nicht eingegeben' : `${cardPoints} zu ${100 - cardPoints}`}
              min={-25}
              max={125}
              step={5}
              value={cardPoints ?? 50}
              onChange={(event) => update({ teamACardPoints: Number(event.target.value) })}
            />
            <div className="mt-1 grid grid-cols-3 gap-2">
              <Button
                variant="secondary"
                aria-label={`5 Punkte mehr für ${teamLabel('A')}`}
                onClick={() => update({ teamACardPoints: Math.min(125, (cardPoints ?? 45) + 5) })}
              >
                +5
              </Button>
              <Button variant="secondary" onClick={() => update({ teamACardPoints: 50 })}>
                50 : 50
              </Button>
              <Button
                variant="secondary"
                aria-label={`5 Punkte mehr für ${teamLabel('B')}`}
                onClick={() => update({ teamACardPoints: Math.max(-25, (cardPoints ?? 55) - 5) })}
              >
                +5
              </Button>
            </div>
          </div>
        </section>
      )}

      <ActionBar>
        <Problems items={problems} />
        <div aria-live="polite" className="grid grid-cols-2 gap-3 text-lg font-bold tabular-nums">
          {(['A', 'B'] as const).map((team) => (
            <p key={team} className={`flex justify-between gap-2 ${team === 'A' ? 'text-team-a' : 'text-team-b'}`}>
              <span className="truncate">{teamLabel(team)}</span>
              <span data-testid={`preview-${team}`}>{scores ? formatDelta(scores[team]) : '–'}</span>
            </p>
          ))}
        </div>
        <Button onClick={save}>Runde speichern</Button>
      </ActionBar>
    </div>
  )
}
