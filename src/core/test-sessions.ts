import type { Session } from './session'

// Feste Beispieldaten für Tests, bewusst als Literale: So fallen Formatänderungen auf.

export const tichuSession = (id = 'tichu-1'): Session => ({
  id,
  gameId: 'tichu',
  rulesVersion: 'fata-morgana-2004.v1',
  schemaVersion: 1,
  createdAt: '2026-12-20T18:00:00.000Z',
  updatedAt: '2026-12-20T18:30:00.000Z',
  status: 'active',
  players: [
    { id: 'a1', name: 'Anna' },
    { id: 'a2', name: 'Ben' },
    { id: 'b1', name: 'Cleo' },
    { id: 'b2', name: 'Dan' },
  ],
  config: { targetScore: 1000, teams: { A: ['a1', 'a2'], B: ['b1', 'b2'] } },
  rounds: [
    { kind: 'cards', teamACardPoints: 65, firstOut: 'a1', calls: { a1: 'small', a2: 'none', b1: 'none', b2: 'none' } },
  ],
})

const noBonus = { standard14: 0, black14: 0, mermaidByPirate: 0, pirateBySkullKing: 0, skullKingByMermaid: 0 }

export const skullKingSession = (id = 'skull-king-1'): Session => ({
  id,
  gameId: 'skull-king',
  rulesVersion: 'grandpa-beck-classic-2024.v1',
  schemaVersion: 1,
  createdAt: '2026-12-21T18:00:00.000Z',
  updatedAt: '2026-12-21T19:00:00.000Z',
  status: 'active',
  players: [
    { id: 'p1', name: 'Émilie 🏴‍☠️' },
    { id: 'p2', name: 'Finn' },
    { id: 'p3', name: 'Gina' },
  ],
  config: {},
  rounds: [
    {
      cardsDealt: 1,
      results: {
        p1: { bid: 1, tricksWon: 1, bonuses: { ...noBonus, standard14: 1, skullKingByMermaid: 1 } },
        p2: { bid: 0, tricksWon: 0, bonuses: noBonus },
        p3: { bid: 1, tricksWon: 0, bonuses: noBonus },
      },
    },
  ],
})

export const unknownSession = (id = 'jass-1'): Session => ({
  ...tichuSession(id),
  gameId: 'jass',
  rulesVersion: 'schieber.v3',
  config: { trumpf: ['rosen', { faktor: 2 }] },
  rounds: [{ punkte: [157, 0] }, null, 'frei'],
})
