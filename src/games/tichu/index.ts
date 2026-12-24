import type { GameDefinition } from '../../core/game'
import { RoundEntry } from './RoundEntry'
import { Scoreboard } from './Scoreboard'
import { Setup } from './Setup'
import cover from './cover.webp'
import * as rules from './rules'

export const tichu: GameDefinition<rules.TichuConfig, rules.TichuRound> = {
  id: 'tichu',
  name: 'Tichu',
  tagline: '4 Spieler, 2 Teams, bis 1000 Punkte',
  cover,
  rulesVersion: rules.TICHU_RULES_VERSION,
  rulesLabel: 'Fata Morgana, Tichu Nanking',
  configSchema: rules.tichuConfigSchema,
  roundSchema: rules.tichuRoundSchema,
  createInitialConfig: rules.createInitialConfig,
  validateSetup: rules.validateSetup,
  validateRound: rules.validateRound,
  getParties: rules.getParties,
  scoreRound: rules.scoreRound,
  calculateTotals: rules.calculateTotals,
  getGameStatus: rules.getGameStatus,
  inlineEntry: true,
  Setup,
  RoundEntry,
  Scoreboard,
}
