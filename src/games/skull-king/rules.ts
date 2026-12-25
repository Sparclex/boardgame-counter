import { z } from 'zod'
import { sumRounds, type GameContext, type GameStatus, type Party, type Prediction, type Scores } from '../../core/game'

// Regeln, Quelle und Beispielrechnungen: docs/RULES.md

export const SKULL_KING_RULES_VERSION = 'cards-to-13-or-14.v2'
/** Kannte nur Karten bis 14 und speicherte keine Einstellungen. */
export const SKULL_KING_RULES_VERSION_1 = 'grandpa-beck-classic-2024.v1'
export const MIN_PLAYERS = 2
export const REGULAR_ROUNDS = 10

/** Karten bis 13 sind die Ausgabe von Schmidt, bis 14 die von Grandpa Beck. Daraus folgt die ganze Wertung. */
export const skullKingConfigSchema = z.strictObject({ highestCard: z.union([z.literal(13), z.literal(14)]) })
export type SkullKingConfig = z.infer<typeof skullKingConfigSchema>
export const skullKingConfigSchemaV1 = z.strictObject({}).transform((): SkullKingConfig => ({ highestCard: 14 }))

interface Bonus {
  id: keyof Bonuses
  label: string
  points: number
  max: number
}

const BONUSES_TO_14: Bonus[] = [
  { id: 'standard14', label: '14 in Gelb, Grün, Violett', points: 10, max: 3 },
  { id: 'black14', label: 'Schwarze 14', points: 20, max: 1 },
  { id: 'mermaidByPirate', label: 'Meerjungfrau durch Pirat', points: 20, max: 2 },
  // Fünf Piraten und die als Pirat gespielte Tigerin.
  { id: 'pirateBySkullKing', label: 'Pirat durch Skull King', points: 30, max: 6 },
  { id: 'skullKingByMermaid', label: 'Skull King durch Meerjungfrau', points: 40, max: 1 },
]
const BONUSES_TO_13: Bonus[] = [
  // Fünf Piraten und Scary Mary, auch als Escape gespielt.
  { id: 'pirateBySkullKing', label: 'Pirat durch Skull King', points: 30, max: 6 },
  { id: 'skullKingByMermaid', label: 'Skull King durch Meerjungfrau', points: 50, max: 1 },
]

/** Bonusereignisse mit Punkten und Höchstzahl je Runde laut Kartensatz. */
export function bonusesFor({ highestCard }: SkullKingConfig): Bonus[] {
  return highestCard === 13 ? BONUSES_TO_13 : BONUSES_TO_14
}

export function maxPlayers({ highestCard }: SkullKingConfig): number {
  return highestCard === 13 ? 6 : 8
}

/** Zu zweit spielt bei Karten bis 14 Graybeards Geist eine dritte Hand. */
export function hasGhost({ highestCard }: SkullKingConfig, playerCount: number): boolean {
  return highestCard === 14 && playerCount === 2
}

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
const bonusIds = Object.keys(NO_BONUSES) as (keyof Bonuses)[]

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

export function bonusPoints(result: PlayerResult, config: SkullKingConfig): number {
  if (!isBidMet(result)) return 0
  return bonusesFor(config).reduce((sum, bonus) => sum + result.bonuses[bonus.id] * bonus.points, 0)
}

export function scoreResult(result: PlayerResult, cardsDealt: number, config: SkullKingConfig): number {
  if (result.bid === 0) return isBidMet(result) ? 10 * cardsDealt : -10 * cardsDealt
  if (!isBidMet(result)) return -10 * Math.abs(result.bid - result.tricksWon)
  return 20 * result.bid + bonusPoints(result, config)
}

export function validateSetup({ config, players }: Context): string[] {
  return players.length >= MIN_PLAYERS && players.length <= maxPlayers(config)
    ? []
    : [`Skull King braucht ${MIN_PLAYERS} bis ${maxPlayers(config)} Spieler.`]
}

export function validateRound(round: SkullKingRound, roundIndex: number, { config, players }: Context): string[] {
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
  if (hasGhost(config, players.length) ? tricks > cardsDealt : tricks !== cardsDealt) {
    problems.push(`${tricks} Stiche eingetragen, gespielt wurden ${cardsDealt}.`)
  }
  problems.push(...validateBonuses(list, config))
  return problems
}

function validateBonuses(results: PlayerResult[], config: SkullKingConfig): string[] {
  const problems: string[] = []
  const bonuses = bonusesFor(config)
  const total = (id: keyof Bonuses) => results.reduce((sum, result) => sum + result.bonuses[id], 0)

  if (results.some((r) => bonusIds.some((id) => r.bonuses[id] > 0 && !bonuses.some((bonus) => bonus.id === id)))) {
    problems.push('Diesen Bonus gibt es mit Karten bis 13 nicht.')
  }
  for (const bonus of bonuses) {
    if (total(bonus.id) > bonus.max) problems.push(`${bonus.label}: höchstens ${bonus.max} je Runde.`)
  }
  if (results.some((r) => r.tricksWon === 0 && bonuses.some((bonus) => r.bonuses[bonus.id] > 0))) {
    problems.push('Ohne Stich gibt es keinen Bonus.')
  }
  // Der Skull King liegt in genau einem Stich: Er fängt oder wird gefangen.
  const skullKingWinners = results.filter((r) => r.bonuses.pirateBySkullKing + r.bonuses.skullKingByMermaid > 0)
  if (skullKingWinners.length > 1 || (total('pirateBySkullKing') > 0 && total('skullKingByMermaid') > 0)) {
    problems.push('Der Skull King liegt nur in einem Stich: Er fängt Piraten oder wird gefangen.')
  }
  // Ein Stich hat eine Karte je Hand.
  const otherHands = results.length - 1 + (hasGhost(config, results.length) ? 1 : 0)
  if (otherHands < 6 && total('pirateBySkullKing') > otherHands) {
    problems.push(
      `In einem Stich fängt der Skull King höchstens ${otherHands} ${otherHands === 1 ? 'Pirat' : 'Piraten'}.`,
    )
  }
  if (total('skullKingByMermaid') === 1 && total('mermaidByPirate') === 2) {
    problems.push('Eine der beiden Meerjungfrauen hat den Skull King gefangen, also fing ein Pirat höchstens eine.')
  }
  return problems
}

export function getParties({ players }: Context): Party[] {
  return players.map((player) => ({ id: player.id, label: player.name, playerIds: [player.id] }))
}

export function getPredictions({ results }: SkullKingRound): Prediction[] {
  return Object.entries(results).map(([playerId, result]) => ({ playerId, label: 'Ansagen', met: isBidMet(result) }))
}

export function scoreRound(round: SkullKingRound, _roundIndex: number, { config }: Context): Scores {
  return Object.fromEntries(
    Object.entries(round.results).map(([id, result]) => [id, scoreResult(result, round.cardsDealt, config)]),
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
  // Das Heft von Schmidt kennt keine Zusatzrunde.
  if (context.config.highestCard === 13) return { state: 'finished' }
  return {
    state: 'active',
    notice: 'Gleichstand an der Spitze: Spielt eine Zusatzrunde.',
  }
}
