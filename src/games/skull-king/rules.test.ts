import { describe, expect, it } from 'vite-plus/test'
import * as sk from './rules'
import type { Bonuses, PlayerResult, SkullKingRound } from './rules'

const result = (bid: number, tricksWon: number, bonuses: Partial<Bonuses> = {}): PlayerResult => ({
  bid,
  tricksWon,
  bonuses: { ...sk.NO_BONUSES, ...bonuses },
})
const round = (cardsDealt: number, ...results: PlayerResult[]): SkullKingRound => ({
  cardsDealt,
  results: Object.fromEntries(results.map((r, i) => [`p${i + 1}`, r])),
})
const table = (count: number, highestCard: 13 | 14 = 14) => ({
  config: { highestCard },
  players: Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` })),
})
/** p1 gewinnt alle Stiche; alle Ansagen sind frei wählbar. */
const sweep = (cards: number, bids: number[]) => round(cards, ...bids.map((bid, i) => result(bid, i === 0 ? cards : 0)))

describe('Skull King: Beispielrechnungen aus docs/RULES.md', () => {
  it.each<[string, PlayerResult, number, number]>([
    ['Calvin: Ansage 3, 3 Stiche', result(3, 3), 5, 60],
    ['Angela: Ansage 2, 4 Stiche', result(2, 4), 5, -20],
    ['zu wenige Stiche', result(5, 1), 6, -40],
    ['Kate: Nullansage in Runde 7 erfüllt', result(0, 0), 7, 70],
    ['Johnny: Nullansage in Runde 9 verfehlt', result(0, 2), 9, -90],
    ['Runde 9 mit 8 Spielern: 8 Karten zählen', result(0, 0), 8, 80],
    ['Morgan: gelbe 14 und Skull King', result(1, 1, { standard14: 1, skullKingByMermaid: 1 }), 3, 70],
    ['Ryan: Bonus verfällt bei verfehlter Ansage', result(2, 1, { standard14: 1 }), 5, -10],
    [
      'jede Bonusart einzeln gewichtet',
      result(4, 4, { standard14: 3, black14: 1, mermaidByPirate: 2, pirateBySkullKing: 1 }),
      9,
      80 + 30 + 20 + 40 + 30,
    ],
  ])('%s', (_name, player, cards, points) => {
    expect(sk.scoreResult(player, cards, { highestCard: 14 })).toBe(points)
  })
})

describe('Skull King: Rundenprüfung', () => {
  it('teilt 1 bis 10 Karten aus, mit 8 Spielern in Runde 9 und 10 nur 8', () => {
    const cards = (players: number) => Array.from({ length: 10 }, (_, i) => sk.regularCards(i, players))
    expect(cards(7)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(cards(8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 8, 8])
    const zeros = Array.from({ length: 7 }, () => 0)
    expect(sk.validateRound(sweep(9, [8, ...zeros]), 8, table(8))).toHaveLength(1)
    expect(sk.validateRound(sweep(8, [8, ...zeros]), 8, table(8))).toEqual([])
  })

  it('verlangt, dass alle Stiche verteilt sind', () => {
    expect(sk.validateRound(round(3, result(1, 1), result(1, 1), result(0, 1)), 2, table(3))).toEqual([])
    expect(sk.validateRound(round(3, result(1, 1), result(1, 1), result(0, 0)), 2, table(3))).toHaveLength(1)
    expect(sk.validateRound(round(3, result(1, 2), result(1, 1), result(0, 1)), 2, table(3))).toHaveLength(1)
  })

  it('lässt zu zweit Stiche für Graybeards Geist offen', () => {
    expect(sk.validateRound(round(3, result(1, 1), result(0, 0)), 2, table(2))).toEqual([])
    expect(sk.validateRound(round(3, result(2, 2), result(2, 2)), 2, table(2))).toHaveLength(1)
  })

  it('lässt die Summe der Ansagen frei', () => {
    expect(sk.validateRound(round(2, result(2, 1), result(2, 1), result(2, 0)), 1, table(3))).toEqual([])
  })

  it.each<[string, Partial<Bonuses>, Partial<Bonuses>]>([
    ['vier farbige 14er', { standard14: 2 }, { standard14: 2 }],
    ['zwei schwarze 14', { black14: 1 }, { black14: 1 }],
    ['Skull King fängt und wird gefangen', { pirateBySkullKing: 1 }, { skullKingByMermaid: 1 }],
    ['zwei Spieler fangen mit dem Skull King', { pirateBySkullKing: 1 }, { pirateBySkullKing: 1 }],
    ['drei Piraten in einem Stich zu dritt', { pirateBySkullKing: 3 }, {}],
    ['drei Meerjungfrauen', { mermaidByPirate: 2 }, { skullKingByMermaid: 1 }],
  ])('lehnt ab: %s', (_name, first, second) => {
    const entry = round(5, result(3, 3, first), result(2, 2, second), result(0, 0))
    expect(sk.validateRound(entry, 4, table(3))).toHaveLength(1)
  })

  it('erlaubt die Höchstwerte und lehnt Boni ohne Stich ab', () => {
    const most = round(
      5,
      result(3, 3, { pirateBySkullKing: 2, standard14: 3 }),
      result(2, 2, { mermaidByPirate: 2, black14: 1 }),
      result(0, 0),
    )
    expect(sk.validateRound(most, 4, table(3))).toEqual([])
    const noTrick = round(5, result(5, 5), result(0, 0, { black14: 1 }), result(0, 0))
    expect(sk.validateRound(noTrick, 4, table(3))).toHaveLength(1)
  })
})

describe('Skull King: Spielende', () => {
  // p1 gewinnt alle Stiche und verfehlt die Nullansage: −10 × (1 + … + 10) = −550.
  // p2 und p3 erfüllen ihre Nullansage: je +550.
  const tiedGame = Array.from({ length: 10 }, (_, i) => sweep(i + 1, [0, 0, 0]))

  it('endet nach Runde 10 mit der höchsten Punktzahl, auch bei negativen Werten', () => {
    const rounds = Array.from({ length: 10 }, (_, i) => sweep(i + 1, [0, 0, 1]))
    expect(sk.calculateTotals(rounds, table(3))).toEqual({ p1: -550, p2: 550, p3: -100 })
    expect(sk.getGameStatus(rounds.slice(0, 9), table(3))).toEqual({ state: 'active' })
    expect(sk.getGameStatus(rounds, table(3))).toEqual({ state: 'finished', winnerId: 'p2' })
  })

  it('verlangt bei Gleichstand Zusatzrunden mit frei gewählter Kartenzahl', () => {
    expect(sk.getGameStatus(tiedGame, table(3))).toMatchObject({
      state: 'active',
      notice: expect.any(String),
    })
    const extra = round(4, result(0, 0), result(1, 1), result(3, 3))
    expect(sk.validateRound(extra, 10, table(3))).toEqual([])
    expect(sk.getGameStatus([...tiedGame, extra], table(3))).toEqual({
      state: 'finished',
      winnerId: 'p3',
    })
  })

  it('ignoriert einen Gleichstand hinter der Spitze', () => {
    const rounds = Array.from({ length: 10 }, (_, i) => sweep(i + 1, [i + 1, 1, 1]))
    expect(sk.getGameStatus(rounds, table(3))).toEqual({ state: 'finished', winnerId: 'p1' })
  })
})

describe('Skull King mit Karten bis 13', () => {
  it.each<[string, PlayerResult, number, number]>([
    ['Ansage 3, 3 Stiche', result(3, 3), 5, 60],
    ['Ansage 5, 1 Stich', result(5, 1), 6, -40],
    ['Nullansage in Runde 4 erfüllt', result(0, 0), 4, 40],
    ['Nullansage in Runde 9 verfehlt', result(0, 2), 9, -90],
    ['zwei Piraten gefangen', result(1, 1, { pirateBySkullKing: 2 }), 3, 80],
    ['Skull King gefangen: 50 statt 40', result(1, 1, { skullKingByMermaid: 1 }), 3, 70],
    ['Bonus verfällt bei verfehlter Ansage', result(2, 1, { skullKingByMermaid: 1 }), 3, -10],
  ])('%s', (_name, player, cards, points) => {
    expect(sk.scoreResult(player, cards, { highestCard: 13 })).toBe(points)
  })

  it('erlaubt 2 bis 6 Spieler', () => {
    expect([1, 2, 6, 7].map((count) => sk.validateSetup(table(count, 13)).length)).toEqual([1, 0, 0, 1])
  })

  it.each(['standard14', 'black14', 'mermaidByPirate'] as const)('lehnt den Bonus %s ab', (id) => {
    const entry = round(3, result(3, 3, { [id]: 1 }), result(0, 0), result(0, 0))
    expect(sk.validateRound(entry, 2, table(3, 14))).toEqual([])
    expect(sk.validateRound(entry, 2, table(3, 13))).toHaveLength(1)
  })

  it('kennt zu zweit keinen Geist', () => {
    expect(sk.validateRound(round(3, result(1, 1), result(0, 0)), 2, table(2, 13))).toHaveLength(1)
    const twoPirates = round(3, result(3, 3, { pirateBySkullKing: 2 }), result(0, 0))
    expect(sk.validateRound(twoPirates, 2, table(2, 14))).toEqual([])
    expect(sk.validateRound(twoPirates, 2, table(2, 13))).toHaveLength(1)
  })

  it('endet nach Runde 10 auch bei Gleichstand', () => {
    const rounds = Array.from({ length: 10 }, (_, i) => sweep(i + 1, [0, 0, 0]))
    expect(sk.getGameStatus(rounds.slice(0, 9), table(3, 13))).toEqual({ state: 'active' })
    expect(sk.getGameStatus(rounds, table(3, 13))).toEqual({ state: 'finished' })
  })
})
