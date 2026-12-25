import { z } from 'zod'
import { sumRounds, type GameContext, type GameStatus, type Party, type Prediction, type Scores } from '../../core/game'
import type { Player } from '../../core/session'

// Regeln, Quelle und Beispielrechnungen: docs/RULES.md

export const TICHU_RULES_VERSION = 'fata-morgana-2004.v1'
export const DEFAULT_TARGET = 1000

const teamSchema = z.tuple([z.string(), z.string()])
export const tichuConfigSchema = z.strictObject({
  targetScore: z.number().int().min(100).max(10_000).multipleOf(5),
  teams: z.strictObject({ A: teamSchema, B: teamSchema }),
})
export type TichuConfig = z.infer<typeof tichuConfigSchema>
export type TeamId = keyof TichuConfig['teams']

export const callSchema = z.enum(['none', 'small', 'grand'])
export type Call = z.infer<typeof callSchema>

const roundBase = {
  /** Ansage je Spieler-ID. */
  calls: z.record(z.string(), callSchema),
  /** Spieler, der zuerst alle Karten los war. */
  firstOut: z.string(),
}
export const tichuRoundSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('cards'),
    ...roundBase,
    /** Kartenpunkte von Team A; Team B erhält 100 minus diesen Wert. */
    teamACardPoints: z.number().int().min(-25).max(125).multipleOf(5),
  }),
  // Das Siegerteam ist das Team von firstOut.
  z.strictObject({ kind: z.literal('double'), ...roundBase }),
])
export type TichuRound = z.infer<typeof tichuRoundSchema>

type Context = GameContext<TichuConfig>

const CALL_POINTS: Record<Call, number> = { none: 0, small: 100, grand: 200 }

export const CALL_LABELS = { small: 'Tichu', grand: 'Grosses Tichu' }

export function createInitialConfig(players: Player[]): TichuConfig {
  const [a1, a2, b1, b2] = players
  if (!a1 || !a2 || !b1 || !b2 || players.length !== 4) throw new Error('Tichu braucht genau 4 Spieler.')
  return { targetScore: DEFAULT_TARGET, teams: { A: [a1.id, a2.id], B: [b1.id, b2.id] } }
}

export function validateSetup({ config, players }: Context): string[] {
  const assigned = [...config.teams.A, ...config.teams.B]
  const valid =
    players.length === 4 && new Set(assigned).size === 4 && players.every((player) => assigned.includes(player.id))
  return valid ? [] : ['Tichu braucht genau 4 Spieler in 2 Teams zu 2.']
}

export function validateRound(round: TichuRound, _roundIndex: number, { players }: Context): string[] {
  const problems: string[] = []
  const called = Object.keys(round.calls)
  if (called.length !== players.length || !players.every((player) => called.includes(player.id))) {
    problems.push('Zu jedem Spieler gehört genau eine Ansage.')
  }
  if (!players.some((player) => player.id === round.firstOut)) {
    problems.push('Es fehlt, wer zuerst fertig war.')
  }
  return problems
}

export function getParties({ config, players }: Context): Party[] {
  const name = (id: string) => players.find((player) => player.id === id)?.name ?? '?'
  return (['A', 'B'] as const).map((team) => ({
    id: team,
    label: config.teams[team].map(name).join(' & '),
    playerIds: config.teams[team],
  }))
}

export function teamOf(playerId: string, config: TichuConfig): TeamId {
  return config.teams.A.includes(playerId) ? 'A' : 'B'
}

export function getPredictions({ calls, firstOut }: TichuRound): Prediction[] {
  return Object.entries(calls).flatMap(([playerId, call]) =>
    call === 'none' ? [] : [{ playerId, label: CALL_LABELS[call], met: playerId === firstOut }],
  )
}

export function scoreRound(round: TichuRound, _roundIndex: number, { config }: Context): Record<TeamId, number> {
  const scores =
    round.kind === 'cards'
      ? { A: round.teamACardPoints, B: 100 - round.teamACardPoints }
      : { A: 0, B: 0, [teamOf(round.firstOut, config)]: 200 }
  for (const [playerId, call] of Object.entries(round.calls)) {
    const points = CALL_POINTS[call]
    scores[teamOf(playerId, config)] += playerId === round.firstOut ? points : -points
  }
  return scores
}

export function calculateTotals(rounds: TichuRound[], context: Context): Scores {
  return sumRounds({ getParties, scoreRound }, rounds, context)
}

export function getGameStatus(rounds: TichuRound[], context: Context): GameStatus {
  const { A = 0, B = 0 } = calculateTotals(rounds, context)
  if (Math.max(A, B) < context.config.targetScore) return { state: 'active' }
  if (A === B) {
    return { state: 'active', notice: 'Gleichstand: Spielt weiter, bis ein Team vorne liegt.' }
  }
  return { state: 'finished', winnerId: A > B ? 'A' : 'B' }
}
