import { z } from 'zod'
import { sumRounds, type GameContext, type GameStatus, type Party, type Scores } from '../../core/game'

// Regeln, Quelle und Beispielrechnungen: docs/RULES.md

export const SKULL_KING_RULES_VERSION = 'grandpa-beck-classic-2024.v1'
export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 8
export const REGULAR_ROUNDS = 10

/** Die klassische Wertung hat im MVP keine Einstellungen. */
export const skullKingConfigSchema = z.strictObject({})
export type SkullKingConfig = z.infer<typeof skullKingConfigSchema>

/** Bonusereignisse mit Punkten und Höchstzahl je Runde laut Kartensatz. */
export const BONUSES = [
  { id: 'standard14', label: '14 in Gelb, Grün, Violett', points: 10, max: 3 },
  { id: 'black14', label: 'Schwarze 14', points: 20, max: 1 },
  { id: 'mermaidByPirate', label: 'Meerjungfrau durch Pirat', points: 20, max: 2 },
  // Fünf Piraten und die als Pirat gespielte Tigerin.
  { id: 'pirateBySkullKing', label: 'Pirat durch Skull King', points: 30, max: 6 },
  { id: 'skullKingByMermaid', label: 'Skull King durch Meerjungfrau', points: 40, max: 1 },
] as const
export type BonusId = (typeof BONUSES)[number]['id']

const count = z.number().int().min(0)
export const bonusesSchema = z.strictObject({
  standard14: count,
  black14: count,
  mermaidByPirate: count,
  pirateBySkullKing: count,
  skullKingByMermaid: count,
})
export type Bonuses = z.infer<typeof bonusesSchema>
export const NO_BONUSES: Bonuses = {
  standard14: 0,
  black14: 0,
  mermaidByPirate: 0,
  pirateBySkullKing: 0,
  skullKingByMermaid: 0,
}

export const resultSchema = z.strictObject({ bid: count, tricksWon: count, bonuses: bonusesSchema })
export type PlayerResult = z.infer<typeof resultSchema>

export const skullKingRoundSchema = z.strictObject({
  cardsDealt: z.number().int().min(1).max(10),
  /** Ergebnis je Spieler-ID. */
  results: z.record(z.string(), resultSchema),
})
export type SkullKingRound = z.infer<typeof skullKingRoundSchema>

type Context = GameContext<SkullKingConfig>

/** 70 Karten reichen bei 8 Spielern nur für je 8 Karten. */
export function maxCards(playerCount: number): number {
  return playerCount === 8 ? 8 : 10
}

/** Kartenzahl laut Regelheft; undefined in Zusatzrunden, weil es dort keine nennt. */
export function regularCards(roundIndex: number, playerCount: number): number | undefined {
  return roundIndex < REGULAR_ROUNDS ? Math.min(roundIndex + 1, maxCards(playerCount)) : undefined
}

export function isBidMet({ bid, tricksWon }: Pick<PlayerResult, 'bid' | 'tricksWon'>): boolean {
  return bid === tricksWon
}

export function bonusPoints(result: PlayerResult): number {
  if (!isBidMet(result)) return 0
  return BONUSES.reduce((sum, bonus) => sum + result.bonuses[bonus.id] * bonus.points, 0)
}

export function scoreResult(result: PlayerResult, cardsDealt: number): number {
  if (result.bid === 0) return isBidMet(result) ? 10 * cardsDealt : -10 * cardsDealt
  if (!isBidMet(result)) return -10 * Math.abs(result.bid - result.tricksWon)
  return 20 * result.bid + bonusPoints(result)
}

export function validateSetup({ players }: Context): string[] {
  return players.length >= MIN_PLAYERS && players.length <= MAX_PLAYERS
    ? []
    : [`Skull King braucht ${MIN_PLAYERS} bis ${MAX_PLAYERS} Spieler.`]
}

export function validateRound(round: SkullKingRound, roundIndex: number, { players }: Context): string[] {
  const { cardsDealt, results } = round
  const expected = regularCards(roundIndex, players.length)
  if (expected !== undefined && cardsDealt !== expected) return [`Diese Runde hat ${expected} Karten.`]
  if (cardsDealt > maxCards(players.length)) return [`Höchstens ${maxCards(players.length)} Karten je Spieler.`]

  const list = players.flatMap((player) => results[player.id] ?? [])
  if (list.length !== players.length || Object.keys(results).length !== players.length) {
    return ['Zu jedem Spieler gehört genau ein Ergebnis.']
  }
  if (list.some((result) => result.bid > cardsDealt || result.tricksWon > cardsDealt)) {
    return [`Ansage und Stiche dürfen höchstens ${cardsDealt} sein.`]
  }

  const problems: string[] = []
  const tricks = list.reduce((sum, result) => sum + result.tricksWon, 0)
  // Zu zweit gewinnt auch Graybeards Geist Stiche.
  if (players.length === 2 ? tricks > cardsDealt : tricks !== cardsDealt) {
    problems.push(`${tricks} Stiche eingetragen, gespielt wurden ${cardsDealt}.`)
  }
  problems.push(...validateBonuses(list, players.length))
  return problems
}

function validateBonuses(results: PlayerResult[], playerCount: number): string[] {
  const problems: string[] = []
  const total = (id: BonusId) => results.reduce((sum, result) => sum + result.bonuses[id], 0)

  for (const bonus of BONUSES) {
    if (total(bonus.id) > bonus.max) problems.push(`${bonus.label}: höchstens ${bonus.max} je Runde.`)
  }
  if (results.some((r) => r.tricksWon === 0 && BONUSES.some((bonus) => r.bonuses[bonus.id] > 0))) {
    problems.push('Ohne Stich gibt es keinen Bonus.')
  }
  // Der Skull King liegt in genau einem Stich: Er fängt oder wird gefangen.
  const skullKingWinners = results.filter((r) => r.bonuses.pirateBySkullKing + r.bonuses.skullKingByMermaid > 0)
  if (skullKingWinners.length > 1 || (total('pirateBySkullKing') > 0 && total('skullKingByMermaid') > 0)) {
    problems.push('Der Skull King liegt nur in einem Stich: Er fängt Piraten oder wird gefangen.')
  }
  // Ein Stich hat eine Karte je Hand; zu zweit kommt Graybeards Hand dazu.
  const otherHands = playerCount === 2 ? 2 : playerCount - 1
  if (otherHands < 6 && total('pirateBySkullKing') > otherHands) {
    problems.push(`In einem Stich fängt der Skull King höchstens ${otherHands} Piraten.`)
  }
  if (total('skullKingByMermaid') === 1 && total('mermaidByPirate') === 2) {
    problems.push('Eine der beiden Meerjungfrauen hat den Skull King gefangen, also fing ein Pirat höchstens eine.')
  }
  return problems
}

export function getParties({ players }: Context): Party[] {
  return players.map((player) => ({ id: player.id, label: player.name }))
}

export function scoreRound(round: SkullKingRound): Scores {
  return Object.fromEntries(
    Object.entries(round.results).map(([id, result]) => [id, scoreResult(result, round.cardsDealt)]),
  )
}

export function calculateTotals(rounds: SkullKingRound[], context: Context): Scores {
  return sumRounds({ getParties, scoreRound }, rounds, context)
}

export function getGameStatus(rounds: SkullKingRound[], context: Context): GameStatus {
  if (rounds.length < REGULAR_ROUNDS) return { state: 'active' }
  const totals = Object.entries(calculateTotals(rounds, context))
  const best = Math.max(...totals.map(([, points]) => points))
  const [winner, ...tied] = totals.filter(([, points]) => points === best)
  if (winner && tied.length === 0) return { state: 'finished', winnerId: winner[0] }
  return {
    state: 'active',
    notice: 'Gleichstand an der Spitze: Spielt eine Zusatzrunde, bis er aufgelöst ist. Die Kartenzahl bestimmt ihr am Tisch.',
  }
}
