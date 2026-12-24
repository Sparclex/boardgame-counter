import { describe, expect, it } from 'vitest'
import type { Player } from '../src/core/session'
import * as skullKing from '../src/games/skull-king/rules'
import * as tichu from '../src/games/tichu/rules'
import { createRandom, playSkullKingRound, playTichuRound } from './simulator'

const seats = (count: number): Player[] => Array.from({ length: count }, (_, i) => ({ id: `s${i}`, name: `S${i}` }))

describe('Gegenprobe mit simulierten Partien', () => {
  it.each([2, 3, 4, 5, 6, 7, 8])('Skull King zu %i: 300 Partien', (count) => {
    const random = createRandom(count)
    const context = { players: seats(count), config: {} }
    for (let game = 0; game < 300; game++) {
      for (let index = 0; index < 10; index++) {
        const played = playSkullKingRound(random, count, index + 1)
        const round: skullKing.SkullKingRound = {
          cardsDealt: skullKing.regularCards(index, count) ?? 0,
          results: Object.fromEntries(
            played.map(({ bid, tricks, captures }, i) => {
              const bonuses = Object.fromEntries(skullKing.BONUSES.map((bonus, b) => [bonus.id, captures[b]]))
              return [`s${i}`, { bid, tricksWon: tricks, bonuses: bonuses as skullKing.Bonuses }]
            }),
          ),
        }
        expect(skullKing.validateRound(round, index, context)).toEqual([])
        expect(Object.values(skullKing.scoreRound(round))).toEqual(played.map((result) => result.points))
      }
    }
  })

  it('Tichu: 20 000 Runden', () => {
    const random = createRandom(1)
    const players = seats(4)
    const context = { players, config: tichu.createInitialConfig(players) }
    for (let i = 0; i < 20_000; i++) {
      const { firstOut, calls, cards, points } = playTichuRound(random)
      const base = { firstOut: `s${firstOut}`, calls: Object.fromEntries(calls.map((call, seat) => [`s${seat}`, call])) }
      const round = tichu.tichuRoundSchema.parse(
        cards === undefined ? { kind: 'double', ...base } : { kind: 'cards', teamACardPoints: cards, ...base },
      )
      expect(tichu.validateRound(round, i, context)).toEqual([])
      expect(tichu.scoreRound(round, i, context)).toEqual({ A: points[0], B: points[1] })
    }
  })
})
