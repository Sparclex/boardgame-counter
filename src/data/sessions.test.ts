import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { createBackup, parseBackup } from '../core/backup'
import { skullKingSession, tichuSession, unknownSession } from '../core/test-sessions'
import { registry } from '../games/registry'
import { db } from './db'
import * as store from './sessions'

const round = (teamACardPoints: number) => ({
  kind: 'cards',
  teamACardPoints,
  firstOut: 'a1',
  calls: { a1: 'none', a2: 'none', b1: 'none', b2: 'none' },
})
const double = { kind: 'double', firstOut: 'a1', calls: round(0).calls }
const rounds = async () => (await store.getSession('tichu-1'))?.rounds
const status = async () => (await store.getSession('tichu-1'))?.status

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await db.sessions.add({ ...tichuSession(), rounds: [] })
})

describe('Runden', () => {
  it('fügt hinzu, korrigiert, löscht und macht alles schrittweise rückgängig', async () => {
    await store.addRound('tichu-1', 0, round(60))
    await store.addRound('tichu-1', 1, round(70))
    await store.updateRound('tichu-1', 0, round(10))
    await store.deleteLastRound('tichu-1')
    expect(await rounds()).toEqual([round(10)])
    await store.undoLastChange('tichu-1')
    expect(await rounds()).toEqual([round(10), round(70)])
    await store.undoLastChange('tichu-1')
    expect(await rounds()).toEqual([round(60), round(70)])
    await store.undoLastChange('tichu-1')
    await store.undoLastChange('tichu-1')
    expect(await rounds()).toEqual([])
    await expect(store.undoLastChange('tichu-1')).rejects.toThrow()
  })

  it('legt bei doppeltem Speichern nur eine Runde an', async () => {
    const saves = await Promise.allSettled([
      store.addRound('tichu-1', 0, round(60)),
      store.addRound('tichu-1', 0, round(60)),
    ])
    expect(saves.map((save) => save.status)).toEqual(['fulfilled', 'rejected'])
    expect(await rounds()).toHaveLength(1)
  })

  it('schreibt bei einer ungültigen Runde nichts', async () => {
    await expect(store.addRound('tichu-1', 0, round(63))).rejects.toThrow()
    expect(await rounds()).toEqual([])
    expect(await store.getLastChange('tichu-1')).toBeUndefined()
  })

  it('beendet das Spiel am Ziel und öffnet es nach Korrektur oder Undo wieder', async () => {
    for (let i = 0; i < 5; i++) await store.addRound('tichu-1', i, double)
    expect(await status()).toBe('finished')
    await expect(store.addRound('tichu-1', 5, double)).rejects.toThrow('beendet')
    await store.updateRound('tichu-1', 4, round(50))
    expect(await status()).toBe('active')
    await store.undoLastChange('tichu-1')
    expect(await status()).toBe('finished')
  })

  it('lässt ein vorzeitig beendetes Spiel bei einer Korrektur beendet', async () => {
    await store.addRound('tichu-1', 0, round(60))
    await store.setStatus('tichu-1', 'finished')
    await store.updateRound('tichu-1', 0, round(65))
    expect(await status()).toBe('finished')
    await store.setStatus('tichu-1', 'active')
    expect(await status()).toBe('active')
  })

  it('begrenzt die Rückgängig-Schritte auf die 20 letzten', async () => {
    await store.addRound('tichu-1', 0, round(0))
    for (let i = 1; i <= 21; i++) await store.updateRound('tichu-1', 0, round(i * 5))
    for (let i = 0; i < 20; i++) await store.undoLastChange('tichu-1')
    expect(await rounds()).toEqual([round(5)])
    await expect(store.undoLastChange('tichu-1')).rejects.toThrow()
  })
})

describe('Angefangene Runde', () => {
  it('bleibt bis zum Eintragen erhalten und kehrt nicht verspätet zurück', async () => {
    await store.saveDraft('tichu-1', 0, { bid: 3 })
    expect(await store.getDraft('tichu-1', 0)).toEqual({ bid: 3 })
    expect(await store.getDraft('tichu-1', 1)).toBeUndefined()
    await store.addRound('tichu-1', 0, round(60))
    await store.saveDraft('tichu-1', 0, { bid: 3 })
    expect(await db.drafts.count()).toBe(0)
  })
})

describe('Import', () => {
  const incoming = [tichuSession(), skullKingSession(), unknownSession()]

  it('stellt nach Export und Ersetzen exakt denselben Bestand her', async () => {
    await store.importSessions(incoming, 'replace')
    const before = await store.listSessions()
    const file = createBackup(before, '2026-12-24T10:00:00.000Z')
    await store.importSessions([], 'replace')
    expect(await store.listSessions()).toEqual([])
    await store.importSessions(parseBackup(file, registry).sessions, 'replace')
    expect(await store.listSessions()).toEqual(before)
    expect(before).toHaveLength(3)
  })

  it('behält beim Zusammenführen die lokale Fassung und legt die andere als Kopie an', async () => {
    const local = await store.getSession('tichu-1')
    await store.importSessions(incoming, 'copy')
    expect(await store.getSession('tichu-1')).toEqual(local)
    const copies = (await store.listSessions()).filter((s) => s.gameId === 'tichu' && s.id !== 'tichu-1')
    expect(copies).toEqual([{ ...tichuSession(), id: copies[0]?.id }])
    await store.importSessions(incoming, 'copy')
    expect(await store.listSessions()).toHaveLength(4)
  })

  it('lässt abweichende Spiele auf Wunsch aus', async () => {
    await store.importSessions(incoming, 'skip')
    expect(await rounds()).toEqual([])
    expect(await store.listSessions()).toHaveLength(3)
  })

  it('ändert nichts, wenn das Schreiben mittendrin scheitert', async () => {
    const before = await store.listSessions()
    await expect(store.importSessions([skullKingSession(), skullKingSession()], 'replace')).rejects.toThrow()
    expect(await store.listSessions()).toEqual(before)
  })
})

it('löscht ein Spiel samt Arbeitsdaten', async () => {
  await store.addRound('tichu-1', 0, round(60))
  await store.saveDraft('tichu-1', 1, {})
  await store.deleteSession('tichu-1')
  expect(await Promise.all(db.tables.map((table) => table.count()))).toEqual([0, 0, 0])
})
