import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { formatDelta } from '../../components/format'
import { ActionBar } from '../../components/action-bar'
import { Button } from '../../components/ui/button'
import { Card, CardContent } from '../../components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../../components/ui/collapsible'
import { Toggle } from '../../components/ui/toggle'
import { Problems } from '../../components/problems'
import { Stepper } from '../../components/stepper'
import type { RoundEntryProps } from '../../core/game'
import {
  NO_BONUSES,
  bonusPoints,
  bonusesFor,
  bonusesSchema,
  hasGhost,
  isBidMet,
  maxCards,
  regularCards,
  scoreResult,
  validateRound,
  type PlayerResult,
  type SkullKingConfig,
  type SkullKingRound,
} from './rules'

const entrySchema = z.object({ bid: z.number().nullable(), tricksWon: z.number().nullable(), bonuses: bonusesSchema })
const draftSchema = z.object({
  phase: z.enum(['bids', 'tricks']),
  cardsDealt: z.number().nullable(),
  entries: z.record(z.string(), entrySchema),
})
type Entry = z.infer<typeof entrySchema>
type Draft = z.infer<typeof draftSchema>

const EMPTY: Entry = { bid: null, tricksWon: null, bonuses: NO_BONUSES }

type Props = RoundEntryProps<SkullKingConfig, SkullKingRound>

function initialDraft({ round, draft, players, roundIndex }: Props): Draft {
  if (round) return { phase: 'tricks', cardsDealt: round.cardsDealt, entries: round.results }
  const saved = draftSchema.safeParse(draft)
  if (saved.success) return saved.data
  return { phase: 'bids', cardsDealt: regularCards(roundIndex, players.length) ?? null, entries: {} }
}

function toResult({ bid, tricksWon, bonuses }: Entry): PlayerResult | null {
  if (bid === null || tricksWon === null) return null
  const result = { bid, tricksWon, bonuses }
  // Bei Nullansage und verfehlter Ansage ist die Bonuseingabe ausgeblendet.
  return bid > 0 && isBidMet(result) ? result : { ...result, bonuses: NO_BONUSES }
}

export function RoundEntry(props: Props) {
  const { config, players, roundIndex, onDraftChange, onSave } = props
  const [draft, setDraft] = useState(() => initialDraft(props))
  const [problems, setProblems] = useState<string[]>([])
  const { phase, cardsDealt } = draft
  const isExtraRound = regularCards(roundIndex, players.length) === undefined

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
    if (cardsDealt === null) return setProblems(['Bitte die Kartenzahl wählen.'])
    const missing = players.filter((player) => entryOf(player.id).bid === null).map((player) => player.name)
    if (missing.length > 0) return setProblems([`Ansage fehlt: ${missing.join(', ')}`])
    if (players.some((player) => (entryOf(player.id).bid ?? 0) > cardsDealt)) {
      return setProblems([`Eine Ansage ist höher als ${cardsDealt}.`])
    }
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
    if (cardsDealt === null) return setProblems(['Bitte die Kartenzahl wählen.'])
    const round = { cardsDealt, results }
    const found = validateRound(round, roundIndex, { config, players })
    setProblems(found)
    if (found.length === 0) onSave(round)
  }

  if (phase === 'bids') {
    return (
      <div className="flex flex-1 flex-col gap-4">
        {isExtraRound && (
          <Card>
            <CardContent className="flex items-center justify-between gap-3">
              <span className="font-semibold">Karten je Spieler</span>
              <Stepper
                label="Karten je Spieler"
                value={cardsDealt}
                min={1}
                max={maxCards(players.length)}
                onChange={(value) => setDraft({ ...draft, cardsDealt: value })}
              />
            </CardContent>
          </Card>
        )}
        <h2 className="text-lg font-semibold">
          Ansagen{cardsDealt !== null && ` · ${cardsDealt} ${cardsDealt === 1 ? 'Karte' : 'Karten'}`}
        </h2>
        <ul className="grid grid-cols-1 gap-2">
          {players.map((player) => (
            <li key={player.id}>
              <Card size="sm">
                <CardContent className="flex items-center justify-between gap-3">
                  <span className="truncate text-lg font-semibold">{player.name}</span>
                  <Stepper
                    label={`Ansage ${player.name}`}
                    value={entryOf(player.id).bid}
                    max={cardsDealt ?? maxCards(players.length)}
                    onChange={(bid) => updateEntry(player.id, { bid })}
                  />
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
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
          const bid = entry.bid ?? 0
          return (
            <li key={player.id}>
              <Card size="sm">
                <CardContent>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-lg font-semibold">{player.name}</span>
                    <span className="text-xl font-bold tabular-nums" data-testid={`preview-${player.name}`}>
                      {result && cardsDealt !== null ? formatDelta(scoreResult(result, cardsDealt, config)) : '–'}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <Toggle
                      variant="outline"
                      className="min-h-12 min-w-0 shrink px-4 whitespace-normal"
                      pressed={entry.tricksWon === bid}
                      onPressedChange={() => updateEntry(player.id, { tricksWon: bid })}
                    >
                      <span className="sr-only">{player.name}: </span>
                      Ansage {bid} erfüllt
                    </Toggle>
                    <Stepper
                      label={`Stiche ${player.name}`}
                      value={entry.tricksWon}
                      max={cardsDealt ?? maxCards(players.length)}
                      onChange={(tricksWon) => updateEntry(player.id, { tricksWon })}
                    />
                  </div>
                  {result && bid > 0 && isBidMet(result) && (
                    <Collapsible className="mt-2">
                      <CollapsibleTrigger
                        render={
                          <Button
                            variant="outline"
                            className="group w-full justify-between px-4 text-left font-medium"
                          />
                        }
                      >
                        <span>Bonus {player.name}</span>
                        <span className="flex items-center gap-1 tabular-nums">
                          {formatDelta(bonusPoints(result, config))}
                          <ChevronDown className="group-aria-expanded:rotate-180" />
                        </span>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <ul className="mt-2 grid grid-cols-1 gap-2">
                          {bonusesFor(config).map((bonus) => (
                            <li key={bonus.id} className="flex items-center justify-between gap-3">
                              <span className="text-sm">
                                {bonus.label} <span className="text-muted-foreground">+{bonus.points}</span>
                              </span>
                              <Stepper
                                label={`${bonus.label}, ${player.name}`}
                                value={entry.bonuses[bonus.id]}
                                max={bonus.max}
                                onChange={(value) =>
                                  updateEntry(player.id, { bonuses: { ...entry.bonuses, [bonus.id]: value } })
                                }
                              />
                            </li>
                          ))}
                        </ul>
                      </CollapsibleContent>
                    </Collapsible>
                  )}
                </CardContent>
              </Card>
            </li>
          )
        })}
      </ul>
      <ActionBar>
        <Problems items={problems} />
        <p className="text-center font-medium" aria-live="polite">
          {tricks} von {cardsDealt} Stichen verteilt
          {hasGhost(config, players.length) && (
            <span className="block text-sm text-muted-foreground">Der Rest geht an Graybeards Geist.</span>
          )}
        </p>
        <Button onClick={save}>Runde speichern</Button>
      </ActionBar>
    </div>
  )
}
