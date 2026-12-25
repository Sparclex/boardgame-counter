import { describe, expect, it } from 'vite-plus/test'
import { registry } from '../games/registry'
import { createBackup, parseBackup, planImport } from './backup'
import type { Session } from './session'
import { skullKingSession, tichuSession, unknownSession } from './test-sessions'

const EXPORTED_AT = '2026-12-24T10:00:00.000Z'
const players = ['Anna', 'Zoë']
const create = (...sessions: Session[]) => createBackup({ exportedAt: EXPORTED_AT, sessions, players })
const parse = (text: string) => parseBackup(text, registry)

describe('Backup', () => {
  it('überträgt beide Spiele und unbekannte Regelwerke verlustfrei', () => {
    const sessions = [tichuSession(), skullKingSession(), unknownSession()]
    expect(parse(create(...sessions))).toEqual({
      exportedAt: EXPORTED_AT,
      sessions,
      players,
    })
  })

  it('liest Dateien der Version 1 und übernimmt die Spieler aus den Spielen', () => {
    const file = { format: 'board-game-counter-backup', formatVersion: 1, exportedAt: EXPORTED_AT }
    expect(parse(JSON.stringify({ ...file, sessions: [tichuSession()] })).players).toEqual([
      'Anna',
      'Ben',
      'Cleo',
      'Dan',
    ])
  })

  const broken = { ...tichuSession(), rounds: [{ kind: 'cards', teamACardPoints: 63 }] }
  const [firstRound] = skullKingSession().rounds as { results: { p3: object } }[]
  const surplusTrick = {
    ...skullKingSession(),
    rounds: [
      {
        ...firstRound,
        results: { ...firstRound?.results, p3: { ...firstRound?.results.p3, tricksWon: 1 } },
      },
    ],
  }
  const file = (change: object) => JSON.stringify({ ...JSON.parse(create(tichuSession())), ...change })

  it.each([
    ['kein JSON', '{', 'kein gültiges JSON'],
    ['fremde Datei', '{"foo":1}', 'kein Backup dieser App'],
    ['neueres Dateiformat', file({ formatVersion: 3 }), 'neueren App-Version'],
    ['neuere Session', file({ sessions: [{ ...tichuSession(), schemaVersion: 2 }] }), 'neueren App-Version'],
    ['ungültige Runde neben gültigem Spiel', create(skullKingSession(), broken), 'Spiel 2'],
    ['regelwidrige Stichsumme', create(surplusTrick), '2 Stiche'],
    ['fehlende Spieler', file({ sessions: [{ ...tichuSession(), players: [] }] }), 'beschädigt'],
    ['doppelte ID', create(tichuSession(), tichuSession()), 'mehrfach'],
  ])('lehnt ab: %s', (_name, text, message) => {
    expect(() => parse(text)).toThrow(message)
  })
})

describe('planImport', () => {
  it('trennt neue, gleiche und abweichende Spiele', () => {
    const changed = { ...tichuSession(), rounds: [] }
    const reordered = Object.fromEntries(Object.entries(skullKingSession()).reverse()) as ReturnType<
      typeof skullKingSession
    >
    const plan = planImport([tichuSession(), skullKingSession()], [changed, reordered, unknownSession()])
    expect(plan).toEqual({
      added: [unknownSession()],
      identical: [reordered],
      conflicting: [changed],
    })
  })
})
