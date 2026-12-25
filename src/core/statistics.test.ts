import { describe, expect, it } from 'vite-plus/test'
import { registry } from '../games/registry'
import { openSession, type OpenedSession } from './open-session'
import type { Session } from './session'
import { findRecords, longestStreak, rankPlayers, ratePredictions, summarizeGroups } from './statistics'
import { skullKingSession, tichuSession } from './test-sessions'

function open(session: Session): OpenedSession {
  const opened = openSession(session, registry)
  if (opened.kind !== 'ok') throw new Error(`${session.id}: ${opened.kind}`)
  return opened
}

/** Beendetes freies Spiel; `rounds` nennt die Punkte in der Reihenfolge der Namen. */
function game(day: number, names: string[], rounds: number[][], name = 'Skyjo', lowestWins = true): OpenedSession {
  const at = `2026-12-${String(day).padStart(2, '0')}T18:00:00.000Z`
  return open({
    id: `tag-${day}`,
    gameId: 'custom',
    rulesVersion: 'free-points.v1',
    schemaVersion: 1,
    createdAt: at,
    updatedAt: at,
    status: 'finished',
    // Wie in der App hat dieselbe Person in jedem Spiel eine andere ID.
    players: names.map((player, i) => ({ id: `${day}-${i}`, name: player })),
    config: { name, lowestWins },
    rounds: rounds.map((points) => ({ points: Object.fromEntries(points.map((p, i) => [`${day}-${i}`, p])) })),
  })
}

// Wenigste Punkte gewinnen. Absichtlich nicht nach Datum sortiert.
const skyjo = [
  // Finn 12, Anna 20: Finn lag nach Runde 1 um 7 zurück.
  game(
    3,
    ['Finn', 'anna'],
    [
      [10, 3],
      [2, 17],
    ],
  ),
  // Anna −1, Ben 30, Finn 30
  game(
    1,
    ['Anna', 'Ben', 'Finn'],
    [
      [4, 10, 20],
      [-5, 20, 10],
    ],
  ),
  // Anna und Ben teilen sich den ersten Platz.
  game(2, ['Ben', 'Anna', 'Finn'], [[5, 5, 9]]),
]

describe('rankPlayers', () => {
  it('erkennt Personen am Namen und zählt den geteilten ersten Platz für beide', () => {
    expect(rankPlayers(skyjo)).toEqual([
      { key: 'anna', name: 'anna', games: 3, wins: 2, averagePoints: 8 },
      { key: 'ben', name: 'Ben', games: 2, wins: 1, averagePoints: 17.5 },
      { key: 'finn', name: 'Finn', games: 3, wins: 1, averagePoints: 17 },
    ])
  })

  it('schreibt einen Teamsieg beiden Partnern gut', () => {
    const wins = rankPlayers([open(tichuSession())]).map(({ name, wins }) => [name, wins])
    expect(wins).toEqual([
      ['Anna', 1],
      ['Ben', 1],
      ['Cleo', 0],
      ['Dan', 0],
    ])
  })
})

it('longestStreak folgt dem Datum und bricht bei einer Niederlage ab', () => {
  // Nach der Niederlage am 3. beginnt Anna wieder bei eins.
  expect(longestStreak([game(4, ['Anna', 'Ben'], [[1, 2]]), ...skyjo])).toEqual({ name: 'Anna', wins: 2 })
  expect(longestStreak(skyjo.slice(0, 1))).toBeUndefined()
})

it('summarizeGroups trennt freie Spiele nach Namen, ohne auf Grossschreibung zu achten', () => {
  const groups = summarizeGroups([
    ...skyjo,
    game(4, ['Ben', 'Eva'], [[1, 2]], 'SKYJO'),
    game(5, ['Eva', 'Ben'], [[9, 1]], 'Uno', false),
  ])
  expect(groups).toEqual([
    { id: 'custom:skyjo', title: 'SKYJO', games: 4, champions: { names: ['anna', 'Ben'], wins: 2 } },
    { id: 'custom:uno', title: 'Uno', games: 1, champions: { names: ['Eva'], wins: 1 } },
  ])
})

describe('findRecords', () => {
  it('findet bei wenigsten Punkten die tiefsten Werte', () => {
    expect(findRecords(skyjo)).toEqual({
      bestResult: { holder: 'Anna', points: -1, sessionId: 'tag-1' },
      bestRound: { holder: 'Anna', points: -5, sessionId: 'tag-1' },
      largestWin: { holder: 'Anna', points: 31, sessionId: 'tag-1' },
      closestWin: { holder: 'Finn', points: 8, sessionId: 'tag-3' },
      comeback: { holder: 'Finn', points: 7, sessionId: 'tag-3' },
    })
  })

  it('findet bei meisten Punkten die höchsten und nennt einen einzigen Sieg nicht doppelt', () => {
    const uno = game(
      5,
      ['Eva', 'Ben'],
      [
        [0, 40],
        [90, 10],
      ],
      'Uno',
      false,
    )
    expect(findRecords([uno])).toEqual({
      bestResult: { holder: 'Eva', points: 90, sessionId: 'tag-5' },
      bestRound: { holder: 'Eva', points: 90, sessionId: 'tag-5' },
      largestWin: { holder: 'Eva', points: 40, sessionId: 'tag-5' },
      comeback: { holder: 'Eva', points: 40, sessionId: 'tag-5' },
    })
  })
})

describe('ratePredictions', () => {
  it('zählt bei Tichu jede Art Ansage und nur für den, der sie gemacht hat', () => {
    const session = tichuSession()
    const calls = { a1: 'small', a2: 'none', b1: 'grand', b2: 'small' }
    const rounds = [...session.rounds, { kind: 'double', firstOut: 'b1', calls }]
    expect(ratePredictions([open({ ...session, rounds })])).toEqual([
      {
        label: 'Tichu',
        players: [
          { key: 'anna', name: 'Anna', met: 1, total: 2 },
          { key: 'dan', name: 'Dan', met: 0, total: 1 },
        ],
      },
      { label: 'Grosses Tichu', players: [{ key: 'cleo', name: 'Cleo', met: 1, total: 1 }] },
    ])
  })

  it('zählt bei Wizard die durch die Wolke geänderte Ansage, bei Skull King auch die Null', () => {
    const wizard: Session = {
      ...skullKingSession('w1'),
      gameId: 'wizard',
      rulesVersion: 'amigo-3.0.v1',
      config: { specialCards: true },
      rounds: [
        {
          results: {
            p1: { bid: 0, tricksWon: 1, cloud: 1 },
            p2: { bid: 0, tricksWon: 0, cloud: 0 },
            p3: { bid: 1, tricksWon: 0, cloud: 0 },
          },
        },
      ],
    }
    for (const session of [wizard, skullKingSession()]) {
      const [rate] = ratePredictions([open(session)])
      expect(rate?.players.map(({ name, met }) => [name, met])).toEqual([
        ['Émilie 🏴‍☠️', 1],
        ['Finn', 1],
        ['Gina', 0],
      ])
    }
  })
})
