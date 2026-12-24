import { Cloud } from 'lucide-react'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { ActionBar } from '../../components/action-bar'
import { BidList, TricksCard } from '../../components/bid-tricks'
import { formatDelta } from '../../components/format'
import { Problems } from '../../components/problems'
import { Button } from '../../components/ui/button'
import { Toggle } from '../../components/ui/toggle'
import type { RoundEntryProps } from '../../core/game'
import {
  cardsIn,
  finalBid,
  scoreResult,
  validateRound,
  type PlayerResult,
  type WizardConfig,
  type WizardRound,
} from './rules'

const entrySchema = z.object({
  bid: z.number().nullable(),
  tricksWon: z.number().nullable(),
  /** 0: ohne Wolke; null: Wolke gewählt, Plus oder Minus noch offen. */
  cloud: z.number().nullable(),
})
const draftSchema = z.object({
  phase: z.enum(['bids', 'tricks']),
  entries: z.record(z.string(), entrySchema),
})
type Entry = z.infer<typeof entrySchema>
type Draft = z.infer<typeof draftSchema>

const EMPTY: Entry = { bid: null, tricksWon: null, cloud: 0 }

type Props = RoundEntryProps<WizardConfig, WizardRound>

function initialDraft({ round, draft }: Props): Draft {
  if (round) return { phase: 'tricks', entries: round.results }
  const saved = draftSchema.safeParse(draft)
  return saved.success ? saved.data : { phase: 'bids', entries: {} }
}

function toResult({ bid, tricksWon, cloud }: Entry): PlayerResult | null {
  return bid === null || tricksWon === null || cloud === null ? null : { bid, tricksWon, cloud }
}

export function RoundEntry(props: Props) {
  const { config, players, roundIndex, onDraftChange, onSave } = props
  const [draft, setDraft] = useState(() => initialDraft(props))
  const [problems, setProblems] = useState<string[]>([])
  const { phase } = draft
  const cards = cardsIn(roundIndex)

  useEffect(() => {
    onDraftChange(draft)
  }, [draft, onDraftChange])

  const entryOf = (playerId: string) => draft.entries[playerId] ?? EMPTY
  const updateEntry = (playerId: string, change: Partial<Entry>) =>
    setDraft({ ...draft, entries: { ...draft.entries, [playerId]: { ...entryOf(playerId), ...change } } })

  const tricks = players.reduce((sum, player) => sum + (entryOf(player.id).tricksWon ?? 0), 0)
  const bids = players.reduce((sum, player) => sum + (entryOf(player.id).bid ?? 0), 0)

  const cloudOwner = players.find((player) => entryOf(player.id).cloud !== 0)

  function showPhase(next: Draft['phase']) {
    setProblems([])
    setDraft({ ...draft, phase: next })
    window.scrollTo(0, 0)
  }

  function confirmBids() {
    const missing = players.filter((player) => entryOf(player.id).bid === null).map((player) => player.name)
    if (missing.length > 0) return setProblems([`Ansage fehlt: ${missing.join(', ')}`])
    showPhase('tricks')
  }

  function save() {
    const missing = players.filter((player) => entryOf(player.id).tricksWon === null).map((player) => player.name)
    if (missing.length > 0) return setProblems([`Stiche fehlen: ${missing.join(', ')}`])
    const undecided = players.find((player) => entryOf(player.id).cloud === null)
    if (undecided) return setProblems([`Wolke bei ${undecided.name}: Bitte −1 oder +1 wählen.`])
    const results: Record<string, PlayerResult> = {}
    for (const player of players) {
      const result = toResult(entryOf(player.id))
      if (result) results[player.id] = result
    }
    const round = { results }
    const found = validateRound(round, roundIndex, { config, players })
    setProblems(found)
    if (found.length === 0) onSave(round)
  }

  if (phase === 'bids') {
    return (
      <div className="flex flex-1 flex-col gap-4">
        <h2 className="text-lg font-semibold">
          Ansagen · {cards} {cards === 1 ? 'Karte' : 'Karten'}
        </h2>
        <BidList
          players={players}
          bidOf={(playerId) => entryOf(playerId).bid}
          max={cards}
          onChange={(playerId, bid) => updateEntry(playerId, { bid })}
        />
        <ActionBar>
          <Problems items={problems} />
          <p className="text-center text-muted-foreground">Angesagt: {bids}</p>
          <Button onClick={confirmBids}>Weiter zu den Stichen</Button>
        </ActionBar>
      </div>
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Gewonnene Stiche</h2>
        <Button variant="outline" onClick={() => showPhase('bids')}>
          Ansagen ändern
        </Button>
      </div>
      <ul className="grid grid-cols-1 gap-2">
        {players.map((player) => {
          const entry = entryOf(player.id)
          const result = toResult(entry)
          return (
            <li key={player.id}>
              <TricksCard
                name={player.name}
                bid={finalBid({ bid: entry.bid ?? 0, cloud: entry.cloud ?? 0 })}
                tricksWon={entry.tricksWon}
                max={cards}
                points={result && scoreResult(result)}
                onChange={(tricksWon) => updateEntry(player.id, { tricksWon })}
              >
                {config.specialCards && (
                  <CloudRow
                    name={player.name}
                    bid={entry.bid ?? 0}
                    cloud={entry.cloud}
                    disabled={cloudOwner !== undefined && entry.cloud === 0}
                    onChange={(cloud) => updateEntry(player.id, { cloud })}
                  />
                )}
              </TricksCard>
            </li>
          )
        })}
      </ul>
      <ActionBar>
        <Problems items={problems} />
        <p className="text-center font-medium" aria-live="polite">
          {tricks} von {cards} Stichen verteilt
          {config.specialCards && (
            <span className="block text-sm text-muted-foreground">Stiche mit Bombe zählen für niemanden.</span>
          )}
        </p>
        <Button onClick={save}>Runde speichern</Button>
      </ActionBar>
    </div>
  )
}

interface CloudRowProps {
  name: string
  bid: number
  cloud: number | null
  /** Jemand anderes hat die Wolke. */
  disabled: boolean
  onChange: (cloud: number | null) => void
}

/** Wer den Stich mit der Wolke gewinnt, ändert seine Ansage um eins. */
function CloudRow({ name, bid, cloud, disabled, onChange }: CloudRowProps) {
  const chosen = cloud !== 0
  return (
    <div className="mt-2 flex items-center justify-between gap-3">
      <Toggle
        variant="outline"
        className="min-h-12 px-4"
        pressed={chosen}
        disabled={disabled}
        onPressedChange={(pressed) => onChange(pressed ? null : 0)}
      >
        <span className="sr-only">{name}: </span>
        <Cloud /> Wolke
      </Toggle>
      {chosen && (
        <div role="group" aria-label={`Ansage ${name} mit Wolke`} className="flex gap-2">
          {[-1, 1].map((change) => (
            <Toggle
              key={change}
              variant="outline"
              className="min-h-12 min-w-14 text-lg font-bold tabular-nums"
              pressed={cloud === change}
              disabled={bid + change < 0}
              onPressedChange={() => onChange(change)}
            >
              {formatDelta(change)}
            </Toggle>
          ))}
        </div>
      )}
    </div>
  )
}
