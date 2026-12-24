import { useEffect, useState } from 'react'
import { z } from 'zod'
import { ActionBar } from '../../components/action-bar'
import { BidList, TricksCard } from '../../components/bid-tricks'
import { Problems } from '../../components/problems'
import { Stepper } from '../../components/stepper'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader } from '../../components/ui/card'
import type { RoundEntryProps } from '../../core/game'
import {
  MAX_USES,
  cardsIn,
  finalBid,
  scoreResult,
  validateRound,
  type PlayerResult,
  type WizardConfig,
  type WizardRound,
} from './rules'

const entrySchema = z.object({ bid: z.number().nullable(), tricksWon: z.number().nullable(), cloud: z.number() })
const draftSchema = z.object({
  phase: z.enum(['bids', 'tricks']),
  bombedTricks: z.number(),
  entries: z.record(z.string(), entrySchema),
})
type Entry = z.infer<typeof entrySchema>
type Draft = z.infer<typeof draftSchema>

const EMPTY: Entry = { bid: null, tricksWon: null, cloud: 0 }

type Props = RoundEntryProps<WizardConfig, WizardRound>

function initialDraft({ round, draft }: Props): Draft {
  if (round) return { phase: 'tricks', bombedTricks: round.bombedTricks, entries: round.results }
  const saved = draftSchema.safeParse(draft)
  return saved.success ? saved.data : { phase: 'bids', bombedTricks: 0, entries: {} }
}

function toResult({ bid, tricksWon, cloud }: Entry): PlayerResult | null {
  return bid === null || tricksWon === null ? null : { bid, tricksWon, cloud }
}

export function RoundEntry(props: Props) {
  const { config, players, roundIndex, onDraftChange, onSave } = props
  const [draft, setDraft] = useState(() => initialDraft(props))
  const [problems, setProblems] = useState<string[]>([])
  const { phase, bombedTricks } = draft
  const cards = cardsIn(roundIndex)

  useEffect(() => {
    onDraftChange(draft)
  }, [draft, onDraftChange])

  const entryOf = (playerId: string) => draft.entries[playerId] ?? EMPTY
  const updateEntry = (playerId: string, change: Partial<Entry>) =>
    setDraft({ ...draft, entries: { ...draft.entries, [playerId]: { ...entryOf(playerId), ...change } } })

  const tricks = players.reduce((sum, player) => sum + (entryOf(player.id).tricksWon ?? 0), 0)
  const bids = players.reduce((sum, player) => sum + (entryOf(player.id).bid ?? 0), 0)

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
    const results: Record<string, PlayerResult> = {}
    const missing: string[] = []
    for (const player of players) {
      const result = toResult(entryOf(player.id))
      if (result) results[player.id] = result
      else missing.push(player.name)
    }
    if (missing.length > 0) return setProblems([`Stiche fehlen: ${missing.join(', ')}`])
    const round = { bombedTricks, results }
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

  // Die Wolke trifft nur, wer einen Stich hat. Eine schon eingetragene Änderung bleibt sichtbar.
  const cloudCandidates = players.filter((player) => {
    const { tricksWon, cloud } = entryOf(player.id)
    return (tricksWon ?? 0) > 0 || cloud !== 0
  })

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
                bid={finalBid({ bid: entry.bid ?? 0, cloud: entry.cloud })}
                tricksWon={entry.tricksWon}
                max={cards}
                points={result && scoreResult(result)}
                onChange={(tricksWon) => updateEntry(player.id, { tricksWon })}
              />
            </li>
          )
        })}
      </ul>
      {config.specialCards && (
        <Card size="sm" role="group" aria-label="Sonderkarten">
          <CardHeader>
            <h3 className="text-lg font-semibold">Sonderkarten</h3>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <span>Bombe: Stiche ohne Gewinner</span>
              <Stepper
                label="Stiche mit Bombe"
                value={bombedTricks}
                max={Math.min(MAX_USES, cards)}
                onChange={(value) => setDraft({ ...draft, bombedTricks: value })}
              />
            </div>
            {cloudCandidates.length > 0 && (
              <div className="grid gap-2 border-t border-border pt-3">
                <p>Wolke: neue Ansage</p>
                <ul className="grid grid-cols-1 gap-2">
                  {cloudCandidates.map((player) => {
                    const { bid, cloud } = entryOf(player.id)
                    const announced = bid ?? 0
                    return (
                      <li key={player.id} className="flex items-center justify-between gap-3">
                        <span className="truncate font-semibold">{player.name}</span>
                        <Stepper
                          label={`Ansage mit Wolke ${player.name}`}
                          value={announced + cloud}
                          min={Math.max(0, announced - MAX_USES)}
                          max={announced + MAX_USES}
                          onChange={(value) => updateEntry(player.id, { cloud: value - announced })}
                        />
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}
      <ActionBar>
        <Problems items={problems} />
        <p className="text-center font-medium" aria-live="polite">
          {tricks + bombedTricks} von {cards} Stichen verteilt
        </p>
        <Button onClick={save}>Runde speichern</Button>
      </ActionBar>
    </div>
  )
}
