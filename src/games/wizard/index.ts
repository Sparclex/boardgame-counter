import type { GameDefinition } from '../../core/game'
import { RoundEntry } from './RoundEntry'
import { Scoreboard } from './Scoreboard'
import { Setup } from './Setup'
import cover from './cover.webp'
import * as rules from './rules'

export const wizard: GameDefinition<rules.WizardConfig, rules.WizardRound> = {
  id: 'wizard',
  name: 'Wizard',
  cover,
  rulesVersion: rules.WIZARD_RULES_VERSION,
  configSchema: rules.wizardConfigSchema,
  roundSchema: rules.wizardRoundSchema,
  edition: {
    question: 'Spielt ihr mit Sonderkarten (Jubiläumsedition)?',
    options: [
      { value: 'without', label: 'Ohne' },
      { value: 'with', label: 'Mit' },
    ],
  },
  createInitialConfig: () => ({ specialCards: false }),
  validateSetup: rules.validateSetup,
  validateRound: rules.validateRound,
  getParties: rules.getParties,
  scoreRound: rules.scoreRound,
  getPredictions: rules.getPredictions,
  calculateTotals: rules.calculateTotals,
  getGameStatus: rules.getGameStatus,
  inlineEntry: false,
  Setup,
  RoundEntry,
  Scoreboard,
}
