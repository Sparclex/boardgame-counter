import { z } from 'zod'
import { sumRounds, type GameContext, type GameStatus, type Party, type Scores } from '../../core/game'

// Freies Spiel ohne eigene Regeln: Der Tisch gibt Namen, Wertung und Punkte ein (docs/RULES.md).

export const CUSTOM_RULES_VERSION = 'free-points.v1'
export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 20
export const MAX_NAME_LENGTH = 40

export const customConfigSchema = z.strictObject({
  name: z.string().trim().min(1).max(MAX_NAME_LENGTH),
  lowestWins: z.boolean(),
})
export type CustomConfig = z.infer<typeof customConfigSchema>

export const customRoundSchema = z.strictObject({
  /** Punkte je Spieler-ID. */
  points: z.record(z.string(), z.number().int().min(-99_999).max(99_999)),
})
export type CustomRound = z.infer<typeof customRoundSchema>

type Context = GameContext<CustomConfig>

export function validateSetup({ players }: Context): string[] {
  return players.length >= MIN_PLAYERS && players.length <= MAX_PLAYERS
    ? []
    : [`Das Spiel braucht ${MIN_PLAYERS} bis ${MAX_PLAYERS} Spieler.`]
}

export function validateRound({ points }: CustomRound, _roundIndex: number, { players }: Context): string[] {
  const complete = Object.keys(points).length === players.length && players.every((player) => player.id in points)
  return complete ? [] : ['Zu jedem Spieler gehört genau eine Punktzahl.']
}

export function getParties({ players }: Context): Party[] {
  return players.map((player) => ({ id: player.id, label: player.name, playerIds: [player.id] }))
}

export function scoreRound({ points }: CustomRound): Scores {
  return points
}

export function calculateTotals(rounds: CustomRound[], context: Context): Scores {
  return sumRounds({ getParties, scoreRound }, rounds, context)
}

/** Wann das Spiel endet, weiss nur der Tisch. */
export function getGameStatus(): GameStatus {
  return { state: 'active' }
}
