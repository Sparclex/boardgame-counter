import type { GameDefinition } from '../../core/game'
import { RoundEntry } from './RoundEntry'
import { Scoreboard } from './Scoreboard'
import { Setup } from './Setup'
import cover from './cover.webp'
import * as rules from './rules'

export const tichu: GameDefinition<rules.TichuConfig, rules.TichuRound> = {
  id: 'tichu',
  name: 'Tichu',
  cover,
  rulesVersion: rules.TICHU_RULES_VERSION,
  configSchema: rules.tichuConfigSchema,
  roundSchema: rules.tichuRoundSchema,
  createInitialConfig: rules.createInitialConfig,
  validateSetup: rules.validateSetup,
  validateRound: rules.validateRound,
  getParties: rules.getParties,
  scoreRound: rules.scoreRound,
  getPredictions: rules.getPredictions,
  calculateTotals: rules.calculateTotals,
  getGameStatus: rules.getGameStatus,
  inlineEntry: true,
  Setup,
  RoundEntry,
  Scoreboard,
}
