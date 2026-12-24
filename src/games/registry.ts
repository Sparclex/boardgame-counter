import { registerGame } from '../core/game'
import { createRegistry } from '../core/registry'
import { skullKing } from './skull-king'
import { tichu } from './tichu'

/** Alle Spiele und Regelversionen. Alte Versionen bleiben stehen, damit alte Spiele lesbar sind. */
export const registry = createRegistry([registerGame(tichu), registerGame(skullKing)])
