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
              <span className={`truncate font-semibold ${teamOf(player.id, config) === 'A' ? 'text-team-a' : 'text-team-b'}`}>
                {player.name}
              </span>
              {CALLS.map(({ value, label }) => (
                <Toggle
                  key={value}
                  label={label}
                  playerName={player.name}
                  pressed={call === value}
                  // Nochmals tippen nimmt die Ansage zurück.
                  onClick={() => update({ calls: { ...draft.calls, [player.id]: call === value ? 'none' : value } })}
                />
              ))}
              <Toggle
                label="Zuerst"
                playerName={player.name}
                pressed={draft.firstOut === player.id}
                onClick={() => update({ firstOut: player.id })}
              />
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
        <section aria-label="Kartenpunkte" className="rounded-2xl bg-surface p-3">
          <div className="flex items-center justify-between gap-2 text-3xl font-bold tabular-nums">
            <Button
              variant="secondary"
              className="text-base"
              aria-label={`+5 Punkte für ${teamLabel('A')}`}
              onClick={() => update({ teamACardPoints: Math.min(125, (cardPoints ?? 45) + 5) })}
            >
              +5
            </Button>
            <span className="text-team-a">{cardPoints === null ? '–' : formatPoints(cardPoints)}</span>
            <span className="text-muted">:</span>
            <span className="text-team-b">{cardPoints === null ? '–' : formatPoints(100 - cardPoints)}</span>
            <Button
              variant="secondary"
              className="text-base"
              aria-label={`+5 Punkte für ${teamLabel('B')}`}
              onClick={() => update({ teamACardPoints: Math.max(-25, (cardPoints ?? 55) - 5) })}
            >
              +5
            </Button>
          </div>
          <input
            type="range"
            className="block h-11 w-full accent-primary"
            aria-label={`Kartenpunkte ${teamLabel('A')}`}
            aria-valuetext={cardPoints === null ? 'nicht eingegeben' : `${cardPoints} zu ${100 - cardPoints}`}
            min={-25}
            max={125}
            step={5}
            value={cardPoints ?? 50}
            onChange={(event) => update({ teamACardPoints: Number(event.target.value) })}
          />
        </section>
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

interface ToggleProps {
  label: string
  playerName: string
  pressed: boolean
  onClick: () => void
}

function Toggle({ label, playerName, pressed, onClick }: ToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={`${playerName}: ${label}`}
      className="min-h-11 rounded-xl border border-control bg-surface px-2 text-sm font-medium aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary min-[400px]:px-3 min-[400px]:text-base"
      onClick={onClick}
    >
      {label}
    </button>
  )
}
