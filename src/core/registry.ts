import type { RegisteredGame } from './game'

export interface GameRegistry {
  /** Neueste Regelversion je Spiel, für die Spielauswahl. */
  catalog: RegisteredGame[]
  find: (gameId: string, rulesVersion: string) => RegisteredGame | undefined
}

const key = (gameId: string, rulesVersion: string) => JSON.stringify([gameId, rulesVersion])

/** Mehrere Regelversionen eines Spiels stehen von alt nach neu in der Liste. */
export function createRegistry(games: RegisteredGame[]): GameRegistry {
  const byVersion = new Map<string, RegisteredGame>()
  const latest = new Map<string, RegisteredGame>()
  for (const game of games) {
    const id = key(game.id, game.rulesVersion)
    if (byVersion.has(id)) throw new Error(`${game.id} ${game.rulesVersion} ist doppelt registriert.`)
    byVersion.set(id, game)
    latest.set(game.id, game)
  }
  return {
    catalog: [...latest.values()],
    find: (gameId, rulesVersion) => byVersion.get(key(gameId, rulesVersion)),
  }
}
