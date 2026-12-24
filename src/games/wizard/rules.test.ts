import { describe, expect, it } from 'vite-plus/test'
import * as wizard from './rules'
import type { PlayerResult, WizardRound } from './rules'

const result = (bid: number, tricksWon: number, cloud = 0): PlayerResult => ({ bid, tricksWon, cloud })
const round = (results: PlayerResult[]): WizardRound => ({
  results: Object.fromEntries(results.map((r, i) => [`p${i + 1}`, r])),
})
const table = (count: number, specialCards = false) => ({
  config: { specialCards },
  players: Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, name: `P${i + 1}` })),
})

describe('Wizard: Beispielrechnungen aus docs/RULES.md', () => {
  it.each<[string, PlayerResult, number]>([
    ['Henry: Ansage 2, 2 Stiche', result(2, 2), 40],
    ['Anya: Ansage 2, 1 Stich', result(2, 1), -10],
    ['Freya: Ansage 0, 0 Stiche', result(0, 0), 20],
    ['drei Stiche zu viel', result(1, 4), -30],
    ['Wolke rettet die Ansage', result(2, 3, 1), 50],
    ['Wolke verdirbt die Ansage', result(2, 2, -1), -10],
  ])('%s', (_name, player, points) => {
    expect(wizard.scoreResult(player)).toBe(points)
  })
})

describe('Wizard: Rundenprüfung', () => {
  it('erlaubt 3 bis 6 Spieler', () => {
    expect([2, 3, 6, 7].map((count) => wizard.validateSetup(table(count)).length)).toEqual([1, 0, 0, 1])
  })

  it('verlangt, dass alle Stiche verteilt sind; die Summe der Ansagen ist frei', () => {
    expect(wizard.validateRound(round([result(2, 2), result(2, 1), result(0, 0)]), 2, table(3))).toEqual([])
    expect(wizard.validateRound(round([result(2, 2), result(2, 0), result(0, 0)]), 2, table(3))).toHaveLength(1)
  })

  it('lässt mit Sonderkarten bis zu zwei Stiche für die Bombe offen', () => {
    const sweep = (tricks: number) => round([result(4, tricks), result(0, 0), result(0, 0)])
    const problems = (specialCards: boolean) =>
      [1, 2, 3, 4].map((tricks) => wizard.validateRound(sweep(tricks), 3, table(3, specialCards)).length)
    expect(problems(true)).toEqual([1, 0, 0, 0])
    expect(problems(false)).toEqual([1, 1, 1, 0])
    const tooMany = round([result(4, 4), result(1, 1), result(0, 0)])
    expect(wizard.validateRound(tooMany, 3, table(3, true))).toHaveLength(1)
  })

  it('kennt die Wolke nur mit Sonderkarten', () => {
    const clouded = round([result(1, 2, 1), result(1, 1), result(0, 0)])
    expect(wizard.validateRound(clouded, 2, table(3, true))).toEqual([])
    expect(wizard.validateRound(clouded, 2, table(3))).toHaveLength(1)
  })

  it('liest Runden der ersten Fassung, die Bombe und zwei Wolken speicherte', () => {
    const saved = { bombedTricks: 1, ...round([result(0, 1, 1), result(2, 1, -1), result(0, 0)]) }
    const parsed = wizard.wizardRoundSchema.parse(saved)
    expect(wizard.validateRound(parsed, 2, table(3, true))).toEqual([])
    expect(wizard.scoreRound(parsed)).toEqual({ p1: 30, p2: 30, p3: 20 })
  })

  it.each<[string, PlayerResult[]]>([
    ['Wolke ohne Stich', [result(1, 0, 1), result(3, 3), result(0, 0)]],
    ['zwei Änderungen bei einem Stich', [result(3, 1, -2), result(2, 2), result(0, 0)]],
    ['Ansage unter null', [result(0, 1, -1), result(2, 2), result(0, 0)]],
    ['drei Wirkungen der Wolke', [result(1, 1, 1), result(1, 1, 1), result(1, 1, 1)]],
  ])('lehnt ab: %s', (_name, results) => {
    expect(wizard.validateRound(round(results), 2, table(3, true))).toHaveLength(1)
  })
})

describe('Wizard: Spielende', () => {
  /** p1 sagt alle Stiche an und gewinnt sie, alle anderen erfüllen null. */
  const game = (players: number, rounds: number) =>
    Array.from({ length: rounds }, (_, i) =>
      round(Array.from({ length: players }, (_, p) => (p === 0 ? result(i + 1, i + 1) : result(0, 0)))),
    )

  it.each([
    [3, 20],
    [4, 15],
    [5, 12],
    [6, 10],
  ])('endet zu %i nach %i Runden', (players, rounds) => {
    expect(wizard.getGameStatus(game(players, rounds - 1), table(players))).toEqual({ state: 'active' })
    expect(wizard.getGameStatus(game(players, rounds), table(players))).toEqual({ state: 'finished', winnerId: 'p1' })
    expect(wizard.validateRound(game(players, rounds + 1)[rounds] as WizardRound, rounds, table(players))).toHaveLength(
      1,
    )
  })

  it('kennt bei Gleichstand mehrere Gewinner', () => {
    const rounds = game(6, 10).map((r, i) => ({ ...r, results: { ...r.results, p1: result(0, i + 1) } }))
    expect(wizard.getGameStatus(rounds, table(6))).toEqual({ state: 'finished' })
  })
})
