import type { ComponentType, ReactNode } from 'react'
import type { ZodType } from 'zod'
import type { Player } from './session'

export interface GameContext<Config> {
  config: Config
  players: Player[]
}

/** Wer Punkte sammelt: ein Spieler oder ein Team. */
export interface Party {
  id: string
  label: string
  playerIds: string[]
}

/** Punkte je Party-ID. */
export type Scores = Record<string, number>

/** `finished` ohne `winnerId` ist ein Gleichstand. */
export type GameStatus = { state: 'active'; notice?: string } | { state: 'finished'; winnerId?: string }

/** Vorhersage eines Spielers in einer Runde, für die Trefferquote in der Statistik. */
export interface Prediction {
  playerId: string
  label: string
  met: boolean
}

/** Ausgabe des Spiels am Tisch. Die Antwort gilt für alle künftigen Spiele. */
export interface EditionQuestion {
  question: string
  options: { value: string; label: string }[]
}

export interface SetupProps<Config> {
  /** Namen aus der Spielerverwaltung, zuletzt gespielte zuerst. */
  knownPlayers: string[]
  /** Gewählte Option, falls das Spiel `edition` setzt. */
  edition?: string
  onCreate: (players: Player[], config: Config) => void
}

export interface RoundEntryProps<Config, Round> extends GameContext<Config> {
  roundIndex: number
  /** Gesetzt, wenn eine bestehende Runde korrigiert wird. */
  round?: Round
  /** Zwischenstand einer angefangenen Runde. Das Modul prüft ihn selbst. */
  draft?: unknown
  onDraftChange: (draft: unknown) => void
  onSave: (round: Round) => void
}

export interface ScoreboardProps<Config, Round> extends GameContext<Config> {
  rounds: Round[]
  totals: Scores
  /** Maske der laufenden Runde, falls das Spiel `inlineEntry` setzt und noch läuft. */
  currentRound?: ReactNode
  onEditRound: (roundIndex: number) => void
}

export interface GameDefinition<Config, Round> {
  id: string
  name: string
  /** Adresse des Titelbilds. Es liegt im Build, damit es offline erscheint. */
  cover: string
  /** Fixiert die Wertung je Session. Jede Änderung der Wertung braucht eine neue Version. */
  rulesVersion: string
  configSchema: ZodType<Config>
  roundSchema: ZodType<Round>
  /** Fragt die App vor dem ersten Spiel, danach steht die Wahl in den Einstellungen. */
  edition?: EditionQuestion
  createInitialConfig: (players: Player[]) => Config
  /** Fehlermeldungen; leer heisst gültig. */
  validateSetup: (context: GameContext<Config>) => string[]
  validateRound: (round: Round, roundIndex: number, context: GameContext<Config>) => string[]
  getParties: (context: GameContext<Config>) => Party[]
  scoreRound: (round: Round, roundIndex: number, context: GameContext<Config>) => Scores
  calculateTotals: (rounds: Round[], context: GameContext<Config>) => Scores
  getGameStatus: (rounds: Round[], context: GameContext<Config>) => GameStatus
  /** Name eines einzelnen Spiels, falls ihn der Tisch eingibt. */
  titleOf?: (config: Config) => string
  /** Die tiefste Punktzahl gewinnt. */
  lowestWins?: (config: Config) => boolean
  /** Das Spiel kennt kein eigenes Ende: Wer es beendet, erhält ein gültiges Resultat. */
  endsManually?: boolean
  getPredictions?: (round: Round) => Prediction[]
  /** Zeigt die Eingabe der laufenden Runde direkt auf der Punktetafel statt auf einer eigenen Seite. */
  inlineEntry: boolean
  Setup: ComponentType<SetupProps<Config>>
  RoundEntry: ComponentType<RoundEntryProps<Config, Round>>
  Scoreboard: ComponentType<ScoreboardProps<Config, Round>>
}

export type RegisteredGame = GameDefinition<unknown, unknown>

/**
 * Löscht die Typparameter für die Registry. Sicher, weil der Core einem Spiel nur
 * Daten übergibt, die openSession mit den Schemas desselben Spiels geprüft hat.
 */
export function registerGame<Config, Round>(game: GameDefinition<Config, Round>): RegisteredGame {
  return game as unknown as RegisteredGame
}

/** Summiert die Rundenpunkte je Party. Für Spiele ohne abweichende Gesamtwertung. */
export function sumRounds<Config, Round>(
  game: Pick<GameDefinition<Config, Round>, 'getParties' | 'scoreRound'>,
  rounds: Round[],
  context: GameContext<Config>,
): Scores {
  const totals: Scores = Object.fromEntries(game.getParties(context).map((party) => [party.id, 0]))
  rounds.forEach((round, index) => {
    for (const [id, points] of Object.entries(game.scoreRound(round, index, context))) {
      totals[id] = (totals[id] ?? 0) + points
    }
  })
  return totals
}
