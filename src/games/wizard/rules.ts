import { z } from 'zod'
import { sumRounds, type GameContext, type GameStatus, type Party, type Prediction, type Scores } from '../../core/game'

// Regeln, Quelle und Beispielrechnungen: docs/RULES.md

export const WIZARD_RULES_VERSION = 'amigo-3.0.v1'
export const MIN_PLAYERS = 3
export const MAX_PLAYERS = 6
/** Bombe und Wolke gibt es je einmal. Mit der Hexe kommt eine davon zurück auf die Hand und wirkt nochmals. */
export const MAX_USES = 2

/** Sonderkarten liegen den Jubiläumseditionen bei. */
export const wizardConfigSchema = z.strictObject({ specialCards: z.boolean() })
export type WizardConfig = z.infer<typeof wizardConfigSchema>

const count = z.number().int().min(0)
export const resultSchema = z.strictObject({
  /** Vorhersage vor dem ersten Stich. */
  bid: count,
  tricksWon: count,
  /** Änderung der Ansage durch die Wolke. */
  cloud: z.number().int().min(-MAX_USES).max(MAX_USES),
})
export type PlayerResult = z.infer<typeof resultSchema>

export const wizardRoundSchema = z.strictObject({
  /** Schrieb nur die erste Fassung der Maske. Für die Punkte ohne Bedeutung. */
  bombedTricks: count.max(MAX_USES).optional(),
  /** Ergebnis je Spieler-ID. */
  results: z.record(z.string(), resultSchema),
})
export type WizardRound = z.infer<typeof wizardRoundSchema>

type Context = GameContext<WizardConfig>

/** Gespielt wird, bis die 60 Karten des Grundspiels verteilt sind. */
export function totalRounds(playerCount: number): number {
  return 60 / playerCount
}

export function cardsIn(roundIndex: number): number {
  return roundIndex + 1
}

/** Ansage, die am Ende der Runde zählt. */
export function finalBid({ bid, cloud }: Pick<PlayerResult, 'bid' | 'cloud'>): number {
  return bid + cloud
}

export function scoreResult(result: PlayerResult): number {
  const missedBy = Math.abs(finalBid(result) - result.tricksWon)
  return missedBy === 0 ? 20 + 10 * result.tricksWon : -10 * missedBy
}

export function validateSetup({ players }: Context): string[] {
  return players.length >= MIN_PLAYERS && players.length <= MAX_PLAYERS
    ? []
    : [`Wizard braucht ${MIN_PLAYERS} bis ${MAX_PLAYERS} Spieler.`]
}

export function validateRound(round: WizardRound, roundIndex: number, { config, players }: Context): string[] {
  const { results } = round
  const cards = cardsIn(roundIndex)
  if (cards > totalRounds(players.length)) return [`Das Spiel hat nur ${totalRounds(players.length)} Runden.`]

  const list = players.flatMap((player) => results[player.id] ?? [])
  if (list.length !== players.length || Object.keys(results).length !== players.length) {
    return ['Zu jedem Spieler gehört genau ein Ergebnis.']
  }
  if (list.some((result) => result.bid > cards || result.tricksWon > cards)) {
    return [`Ansage und Stiche dürfen höchstens ${cards} sein.`]
  }
  if (!config.specialCards && list.some((result) => result.cloud !== 0)) {
    return ['Die Wolke gibt es nur mit Sonderkarten.']
  }

  const problems: string[] = []
  const tricks = list.reduce((sum, result) => sum + result.tricksWon, 0)
  // Stiche mit Bombe gehören niemandem und fehlen darum in der Summe.
  const fewest = config.specialCards ? cards - MAX_USES : cards
  if (tricks > cards || tricks < fewest) problems.push(`${tricks} Stiche eingetragen, gespielt wurden ${cards}.`)
  if (list.some((result) => finalBid(result) < 0)) problems.push('Auch mit der Wolke ist die Ansage mindestens 0.')
  // Die Wolke wirkt nur auf den, der ihren Stich gewinnt.
  if (list.some((result) => Math.abs(result.cloud) > result.tricksWon)) {
    problems.push('Die Wolke ändert nur die Ansage von jemandem, der ihren Stich gewonnen hat.')
  }
  if (list.reduce((sum, result) => sum + Math.abs(result.cloud), 0) > MAX_USES) {
    problems.push(`Die Wolke wirkt höchstens ${MAX_USES}-mal je Runde.`)
  }
  return problems
}

export function getParties({ players }: Context): Party[] {
  return players.map((player) => ({ id: player.id, label: player.name, playerIds: [player.id] }))
}

export function getPredictions({ results }: WizardRound): Prediction[] {
  return Object.entries(results).map(([playerId, result]) => ({
    playerId,
    label: 'Ansagen',
    met: finalBid(result) === result.tricksWon,
  }))
}

export function scoreRound(round: WizardRound): Scores {
  return Object.fromEntries(Object.entries(round.results).map(([id, result]) => [id, scoreResult(result)]))
}

export function calculateTotals(rounds: WizardRound[], context: Context): Scores {
  return sumRounds({ getParties, scoreRound }, rounds, context)
}

export function getGameStatus(rounds: WizardRound[], context: Context): GameStatus {
  if (rounds.length < totalRounds(context.players.length)) return { state: 'active' }
  const totals = Object.entries(calculateTotals(rounds, context))
  const best = Math.max(...totals.map(([, points]) => points))
  const [winner, ...tied] = totals.filter(([, points]) => points === best)
  return winner && tied.length === 0 ? { state: 'finished', winnerId: winner[0] } : { state: 'finished' }
}
