import { describe, expect, it } from 'vite-plus/test'
import { registry } from '../games/registry'
import { createBackup, parseBackup, planImport } from './backup'
import { skullKingSession, tichuSession, unknownSession } from './test-sessions'

const EXPORTED_AT = '2026-12-24T10:00:00.000Z'
const parse = (text: string) => parseBackup(text, registry)

describe('Backup', () => {
  it('überträgt beide Spiele und unbekannte Regelwerke verlustfrei', () => {
    const sessions = [tichuSession(), skullKingSession(), unknownSession()]
    expect(parse(createBackup(sessions, EXPORTED_AT))).toEqual({
      exportedAt: EXPORTED_AT,
      sessions,
    })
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
  const file = (change: object) =>
    JSON.stringify({ ...JSON.parse(createBackup([tichuSession()], EXPORTED_AT)), ...change })

  it.each([
    ['kein JSON', '{', 'kein gültiges JSON'],
    ['fremde Datei', '{"foo":1}', 'kein Backup dieser App'],
    ['neueres Dateiformat', file({ formatVersion: 2 }), 'neueren App-Version'],
    ['neuere Session', file({ sessions: [{ ...tichuSession(), schemaVersion: 2 }] }), 'neueren App-Version'],
    ['ungültige Runde neben gültigem Spiel', createBackup([skullKingSession(), broken], EXPORTED_AT), 'Spiel 2'],
    ['regelwidrige Stichsumme', createBackup([surplusTrick], EXPORTED_AT), '2 Stiche'],
    ['fehlende Spieler', file({ sessions: [{ ...tichuSession(), players: [] }] }), 'beschädigt'],
    ['doppelte ID', createBackup([tichuSession(), tichuSession()], EXPORTED_AT), 'mehrfach'],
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
