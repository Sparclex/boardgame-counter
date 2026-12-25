import { z } from 'zod'
import type { GameContext, GameStatus, Party, RegisteredGame, Scores } from './game'
import type { GameRegistry } from './registry'
import { nameKey, type Session } from './session'

export interface Standing extends Party {
  points: number
  /** Gleiche Punkte ergeben denselben Rang. */
  rank: number
}

/** Spiele mit derselben `id` gehören in Verlauf und Statistik zusammen. */
export interface GameGroup {
  id: string
  title: string
}

/** Funktioniert auch für Archive, deren Regelwerk die App nicht kennt. */
export function groupOf({ gameId, rulesVersion, config }: Session, registry: GameRegistry): GameGroup {
  const game = registry.find(gameId, rulesVersion)
  const parsed = game?.titleOf && game.configSchema.safeParse(config)
  if (game?.titleOf && parsed?.success) {
    const title = game.titleOf(parsed.data)
    return { id: `${gameId}:${nameKey(title)}`, title }
  }
  return { id: gameId, title: registry.catalog.find((entry) => entry.id === gameId)?.name ?? gameId }
}

export interface OpenedSession {
  kind: 'ok'
  session: Session
  game: RegisteredGame
  group: GameGroup
  context: GameContext<unknown>
  lowestWins: boolean
  totals: Scores
  standings: Standing[]
  gameStatus: GameStatus
  /** Runden, die nach einer Korrektur hinter dem Spielende liegen. */
  roundsAfterEnd: number
}

export type SessionResult =
  | OpenedSession
  | { kind: 'unsupported'; session: Session }
  | { kind: 'invalid'; session: Session; problems: string[] }

/** Prüft config und rounds mit dem Regelwerk der Session und berechnet den Spielstand. */
export function openSession(session: Session, registry: GameRegistry): SessionResult {
  const game = registry.find(session.gameId, session.rulesVersion)
  if (!game) return { kind: 'unsupported', session }

  const config = game.configSchema.safeParse(session.config)
  const rounds = z.array(game.roundSchema).safeParse(session.rounds)
  if (!config.success) return { kind: 'invalid', session, problems: describe('Einstellungen', config.error) }
  if (!rounds.success) return { kind: 'invalid', session, problems: describe('Runden', rounds.error) }

  const context = { config: config.data, players: session.players }
  const setupProblems = game.validateSetup(context)
  if (setupProblems.length > 0) return { kind: 'invalid', session, problems: setupProblems }
  const problems = rounds.data.flatMap((round, index) =>
    game.validateRound(round, index, context).map((problem) => `Runde ${index + 1}: ${problem}`),
  )
  if (problems.length > 0) return { kind: 'invalid', session, problems }

  const totals = game.calculateTotals(rounds.data, context)
  const lowestWins = game.lowestWins?.(config.data) ?? false
  return {
    kind: 'ok',
    session: { ...session, config: config.data, rounds: rounds.data },
    game,
    group: groupOf(session, registry),
    context,
    lowestWins,
    totals,
    standings: rank(game.getParties(context), totals, lowestWins),
    gameStatus: game.getGameStatus(rounds.data, context),
    roundsAfterEnd: countRoundsAfterEnd(game, rounds.data, context),
  }
}

function describe(label: string, error: z.ZodError): string[] {
  return error.issues.slice(0, 5).map((issue) => `${label} ${issue.path.join('.')}: ${issue.message}`)
}

function rank(parties: Party[], totals: Scores, lowestWins: boolean): Standing[] {
  const points = (party: Party) => totals[party.id] ?? 0
  const isAhead = (a: Party, b: Party) => (lowestWins ? points(a) < points(b) : points(a) > points(b))
  return parties
    .map((party) => ({
      ...party,
      points: points(party),
      rank: 1 + parties.filter((other) => isAhead(other, party)).length,
    }))
    .sort((a, b) => a.rank - b.rank)
}

function countRoundsAfterEnd(game: RegisteredGame, rounds: unknown[], context: GameContext<unknown>): number {
  const end = rounds.findIndex((_, i) => game.getGameStatus(rounds.slice(0, i + 1), context).state === 'finished')
  return end === -1 ? 0 : rounds.length - (end + 1)
}
