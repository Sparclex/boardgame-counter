import type { GameDefinition } from '../../core/game'
import { RoundEntry } from './RoundEntry'
import { Scoreboard } from './Scoreboard'
import { Setup } from './Setup'
import cover from './cover.svg'
import * as rules from './rules'

export const custom: GameDefinition<rules.CustomConfig, rules.CustomRound> = {
  id: 'custom',
  name: 'Anderes Spiel',
  cover,
  rulesVersion: rules.CUSTOM_RULES_VERSION,
  configSchema: rules.customConfigSchema,
  roundSchema: rules.customRoundSchema,
  createInitialConfig: () => ({ name: 'Anderes Spiel', lowestWins: false }),
  validateSetup: rules.validateSetup,
  validateRound: rules.validateRound,
  getParties: rules.getParties,
  scoreRound: rules.scoreRound,
  calculateTotals: rules.calculateTotals,
  getGameStatus: rules.getGameStatus,
  titleOf: (config) => config.name,
  lowestWins: (config) => config.lowestWins,
  endsManually: true,
  inlineEntry: false,
  Setup,
  RoundEntry,
  Scoreboard,
}
