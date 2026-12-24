import type { GameDefinition } from '../../core/game'
import { RoundEntry } from './RoundEntry'
import { Scoreboard } from './Scoreboard'
import { Setup } from './Setup'
import cover from './cover.webp'
import * as rules from './rules'

export const skullKing: GameDefinition<rules.SkullKingConfig, rules.SkullKingRound> = {
  id: 'skull-king',
  name: 'Skull King',
  tagline: '2 bis 8 Spieler, 10 Runden',
  cover,
  rulesVersion: rules.SKULL_KING_RULES_VERSION,
  rulesLabel: 'Grandpa Beck, klassische Wertung (2024)',
  configSchema: rules.skullKingConfigSchema,
  roundSchema: rules.skullKingRoundSchema,
  createInitialConfig: () => ({}),
  validateSetup: rules.validateSetup,
  validateRound: rules.validateRound,
  getParties: rules.getParties,
  scoreRound: rules.scoreRound,
  calculateTotals: rules.calculateTotals,
  getGameStatus: rules.getGameStatus,
  inlineEntry: false,
  Setup,
  RoundEntry,
  Scoreboard,
}
