import { describe, expect, it } from 'vite-plus/test'
import { registry } from '../games/registry'
import { NewerSchemaError, migrateSession } from './migrations'
import { openSession } from './open-session'
import { createRegistry } from './registry'
import { SCHEMA_VERSION } from './session'
import { skullKingSession, tichuSession } from './test-sessions'

describe('Registry', () => {
  it('bietet Tichu, Skull King, Wizard und das freie Spiel an', () => {
    expect(registry.catalog.map((game) => game.id)).toEqual(['tichu', 'skull-king', 'wizard', 'custom'])
  })

  it('behält alte Regelversionen und bietet nur die neueste an', () => {
    const tichu = registry.catalog[0]
    if (!tichu) throw new Error('Tichu fehlt')
    const next = { ...tichu, rulesVersion: 'v2', scoreRound: () => ({ A: 1, B: 1 }) }
    const both = createRegistry([tichu, next])
    expect(both.catalog).toEqual([next])
    expect(openSession(tichuSession(), both)).toMatchObject({
      kind: 'ok',
      totals: { A: 165, B: 35 },
    })
    expect(() => createRegistry([tichu, tichu])).toThrow()
  })
})

describe('openSession', () => {
  it('berechnet Punkte und Rangliste aus den Runden', () => {
    expect(openSession(tichuSession(), registry)).toMatchObject({
      kind: 'ok',
      standings: [
        { label: 'Anna & Ben', points: 165, rank: 1 },
        { label: 'Cleo & Dan', points: 35, rank: 2 },
      ],
    })
  })

  it('wertet Skull-King-Spiele der ersten Regelversion unverändert', () => {
    // 20 + 10 für die farbige 14 + 40 für den Skull King
    expect(openSession(skullKingSession(), registry)).toMatchObject({
      kind: 'ok',
      totals: { p1: 70, p2: 10, p3: -10 },
    })
  })

  it('gibt Punktgleichen denselben Rang', () => {
    const opened = openSession({ ...skullKingSession(), rounds: [] }, registry)
    expect(opened.kind === 'ok' && opened.standings.map((standing) => standing.rank)).toEqual([1, 1, 1])
  })

  it.each([{ gameId: 'jass' }, { rulesVersion: 'v99' }])('meldet %o als nicht unterstützt', (change) => {
    expect(openSession({ ...tichuSession(), ...change }, registry).kind).toBe('unsupported')
  })

  it('erkennt ungültige Runden und fremde Einstellungen', () => {
    expect(openSession({ ...tichuSession(), rounds: skullKingSession().rounds }, registry).kind).toBe('invalid')
    expect(openSession({ ...tichuSession(), config: {} }, registry).kind).toBe('invalid')
  })

  it('zählt Runden hinter einem durch Korrektur vorgezogenen Spielende', () => {
    const session = tichuSession()
    const double = {
      kind: 'double',
      firstOut: 'a1',
      calls: { a1: 'none', a2: 'none', b1: 'none', b2: 'none' },
    }
    const opened = openSession({ ...session, rounds: Array.from({ length: 7 }, () => double) }, registry)
    expect(opened).toMatchObject({ kind: 'ok', roundsAfterEnd: 2 })
  })
})

describe('migrateSession', () => {
  it('führt alle Schritte der Reihe nach aus', () => {
    const migrations = {
      1: (raw: Record<string, unknown>) => ({ ...raw, steps: ['1→2'] }),
      2: (raw: Record<string, unknown>) => ({ ...raw, steps: [...(raw.steps as string[]), '2→3'] }),
    }
    expect(migrateSession({ id: 'x', schemaVersion: 1 }, migrations, 3)).toEqual({
      id: 'x',
      schemaVersion: 3,
      steps: ['1→2', '2→3'],
    })
  })

  it('lehnt neuere Daten und fehlende Migrationen ab', () => {
    expect(() => migrateSession({ schemaVersion: SCHEMA_VERSION + 1 })).toThrow(NewerSchemaError)
    expect(() => migrateSession({ schemaVersion: 0 })).toThrow('keine Migration')
  })
})
