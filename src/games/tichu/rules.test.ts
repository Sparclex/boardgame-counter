import { describe, expect, it } from 'vite-plus/test'
import * as tichu from './rules'
import type { Call, TichuRound } from './rules'

const players = ['a1', 'a2', 'b1', 'b2'].map((id) => ({ id, name: id.toUpperCase() }))
const context = { players, config: tichu.createInitialConfig(players) }

const calls = (called: Record<string, Call> = {}) =>
  ({ a1: 'none', a2: 'none', b1: 'none', b2: 'none', ...called }) as const
const cards = (teamACardPoints: number, firstOut = 'a1', called?: Record<string, Call>): TichuRound => ({
  kind: 'cards',
  teamACardPoints,
  firstOut,
  calls: calls(called),
})
const double = (firstOut: string, called?: Record<string, Call>): TichuRound => ({
  kind: 'double',
  firstOut,
  calls: calls(called),
})

describe('Tichu: Beispielrechnungen aus docs/RULES.md', () => {
  it.each<[string, TichuRound, number, number]>([
    ['Karten ohne Ansage', cards(65), 65, 35],
    ['negative Kartenpunkte für A', cards(-25, 'b1'), -25, 125],
    ['negative Kartenpunkte für B', cards(125), 125, -25],
    ['kleines Tichu erfüllt', cards(40, 'a1', { a1: 'small' }), 140, 60],
    ['Ansagen beider Teams', cards(70, 'b1', { a1: 'small', b1: 'grand' }), -30, 230],
    ['Partner zuerst fertig: Tichu verloren', cards(50, 'a2', { a1: 'small' }), -50, 50],
    ['beide Partner sagen an', cards(50, 'b2', { b1: 'small', b2: 'grand' }), 50, 150],
    ['Doppelsieg A', double('a2'), 200, 0],
    ['Doppelsieg B', double('b1'), 0, 200],
    ['Doppelsieg mit Ansagen beider Teams', double('a1', { a1: 'grand', b2: 'small' }), 400, -100],
    ['Doppelsieg, aber Partner war schneller', double('a2', { a1: 'small' }), 100, 0],
  ])('%s', (_name, round, A, B) => {
    expect(tichu.scoreRound(round, 0, context)).toEqual({ A, B })
  })
})

describe('Tichu: Eingaben', () => {
  it.each([-30, 130, 52, 0.5])('lehnt %s Kartenpunkte ab', (points) => {
    expect(tichu.tichuRoundSchema.safeParse(cards(points)).success).toBe(false)
  })

  it('lehnt unbekannte Spieler und fehlende Ansagen ab', () => {
    expect(tichu.validateRound(cards(50, 'fremd'), 0, context)).toHaveLength(1)
    expect(tichu.validateRound({ ...cards(50), calls: { a1: 'none' } }, 0, context)).toHaveLength(1)
    expect(tichu.validateRound(cards(50), 0, context)).toEqual([])
  })

  it('lehnt ein Team mit doppeltem Spieler ab', () => {
    const config = {
      ...context.config,
      teams: { A: ['a1', 'a1'], B: ['b1', 'b2'] },
    } as tichu.TichuConfig
    expect(tichu.validateSetup({ config, players })).toHaveLength(1)
  })
})

describe('Tichu: Spielende', () => {
  const doubles = (team: 'a1' | 'b1', times: number) => Array.from({ length: times }, () => double(team))

  it('endet genau beim Zielwert', () => {
    expect(tichu.getGameStatus([...doubles('a1', 4), cards(95)], context).state).toBe('active') // 895
    expect(tichu.getGameStatus(doubles('a1', 5), context)).toEqual({
      state: 'finished',
      winnerId: 'A',
    })
  })

  it('erreichen beide das Ziel, gewinnt die höhere Punktzahl', () => {
    // A 950, B 950, danach 55 : 145 → 1005 : 1095
    const rounds = [
      ...doubles('a1', 4),
      ...doubles('b1', 4),
      cards(50),
      cards(50),
      cards(50),
      cards(55, 'b1', { b1: 'small' }),
    ]
    expect(tichu.calculateTotals(rounds, context)).toEqual({ A: 1005, B: 1095 })
    expect(tichu.getGameStatus(rounds, context)).toEqual({ state: 'finished', winnerId: 'B' })
  })

  it('geht bei Gleichstand über dem Ziel weiter', () => {
    const tied = [...doubles('a1', 5), ...doubles('b1', 5)]
    expect(tichu.getGameStatus(tied, context)).toMatchObject({
      state: 'active',
      notice: expect.any(String),
    })
    expect(tichu.getGameStatus([...tied, cards(45)], context)).toEqual({
      state: 'finished',
      winnerId: 'B',
    })
  })

  it('beachtet einen anderen Zielwert', () => {
    const config = { ...context.config, targetScore: 500 }
    expect(tichu.getGameStatus(doubles('b1', 3), { players, config })).toEqual({
      state: 'finished',
      winnerId: 'B',
    })
  })
})
