import { ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { BidList, TricksCard } from '../../components/bid-tricks'
import { formatDelta } from '../../components/format'
import { ActionBar } from '../../components/action-bar'
import { Button } from '../../components/ui/button'
import { Card, CardContent } from '../../components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../../components/ui/collapsible'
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

/** Zwischenstände früherer Versionen kennen null für «noch nichts eingegeben». */
const count = z
  .number()
  .nullable()
  .transform((value) => value ?? 0)
const entrySchema = z.object({ bid: count, tricksWon: count, bonuses: bonusesSchema })
const draftSchema = z.object({
  phase: z.enum(['bids', 'tricks']),
  cardsDealt: z.number().nullable(),
  entries: z.record(z.string(), entrySchema),
})
type Draft = z.infer<typeof draftSchema>

const EMPTY: PlayerResult = { bid: 0, tricksWon: 0, bonuses: NO_BONUSES }

type Props = RoundEntryProps<SkullKingConfig, SkullKingRound>

function initialDraft({ round, draft, players, roundIndex }: Props): Draft {
  if (round) return { phase: 'tricks', cardsDealt: round.cardsDealt, entries: round.results }
  const saved = draftSchema.safeParse(draft)
  if (saved.success) return saved.data
  return { phase: 'bids', cardsDealt: regularCards(roundIndex, players.length) ?? null, entries: {} }
}

/** Bei Nullansage und verfehlter Ansage ist die Bonuseingabe ausgeblendet. */
const hasBonusEntry = (entry: PlayerResult) => entry.bid > 0 && isBidMet(entry)

const toResult = (entry: PlayerResult): PlayerResult =>
  hasBonusEntry(entry) ? entry : { ...entry, bonuses: NO_BONUSES }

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
  function updateEntry(playerId: string, change: Partial<PlayerResult>) {
    // Sonst sähe ein zweiter Versuch mit demselben Fehler so aus, als täte der Knopf nichts.
    setProblems([])
    setDraft({ ...draft, entries: { ...draft.entries, [playerId]: { ...entryOf(playerId), ...change } } })
  }

  const tricks = players.reduce((sum, player) => sum + entryOf(player.id).tricksWon, 0)
  const bids = players.reduce((sum, player) => sum + entryOf(player.id).bid, 0)

  function showPhase(next: Draft['phase']) {
    setProblems([])
    setDraft({ ...draft, phase: next })
    window.scrollTo(0, 0)
  }

  function confirmBids() {
    if (cardsDealt === null) return setProblems(['Bitte die Kartenzahl wählen.'])
    if (players.some((player) => entryOf(player.id).bid > cardsDealt)) {
      return setProblems([`Eine Ansage ist höher als ${cardsDealt}.`])
    }
    showPhase('tricks')
  }

  function save() {
    if (cardsDealt === null) return setProblems(['Bitte die Kartenzahl wählen.'])
    const results = Object.fromEntries(players.map((player) => [player.id, toResult(entryOf(player.id))]))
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
        <BidList
          players={players}
          bidOf={(playerId) => entryOf(playerId).bid}
          max={cardsDealt ?? maxCards(players.length)}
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
                bid={entry.bid}
                tricksWon={entry.tricksWon}
                max={cardsDealt ?? maxCards(players.length)}
                points={cardsDealt !== null ? scoreResult(result, cardsDealt, config) : null}
                onChange={(tricksWon) => updateEntry(player.id, { tricksWon })}
              >
                {hasBonusEntry(entry) && (
                  <Collapsible className="mt-2">
                    <CollapsibleTrigger
                      render={
                        <Button variant="outline" className="group w-full justify-between px-4 text-left font-medium" />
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
              </TricksCard>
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
