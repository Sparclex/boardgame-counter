import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { createBackup, parseBackup } from '../core/backup'
import { skullKingSession, tichuSession, unknownSession } from '../core/test-sessions'
import { registry } from '../games/registry'
import { db } from './db'
import { addPlayer, deletePlayer, listPlayers } from './players'
import * as store from './sessions'

const round = (teamACardPoints: number) => ({
  kind: 'cards',
  teamACardPoints,
  firstOut: 'a1',
  calls: { a1: 'none', a2: 'none', b1: 'none', b2: 'none' },
})
const double = { kind: 'double', firstOut: 'a1', calls: round(0).calls }
const rounds = async () => (await store.getSession('tichu-1'))?.rounds
const names = async () => (await listPlayers()).map((player) => player.name)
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
    await store.importBackup({ sessions: incoming, players: [] }, 'replace')
    const before = await store.listSessions()
    const file = createBackup({ exportedAt: '2026-12-24T10:00:00.000Z', sessions: before, players: ['Zoë'] })
    await store.importBackup({ sessions: [], players: [] }, 'replace')
    expect(await store.listSessions()).toEqual([])
    await store.importBackup(parseBackup(file, registry), 'replace')
    expect(await store.listSessions()).toEqual(before)
    expect(before).toHaveLength(3)
    expect(await names()).toEqual(['Zoë'])
  })

  it('behält beim Zusammenführen die lokale Fassung und legt die andere als Kopie an', async () => {
    const local = await store.getSession('tichu-1')
    await store.importBackup({ sessions: incoming, players: [] }, 'copy')
    expect(await store.getSession('tichu-1')).toEqual(local)
    const copies = (await store.listSessions()).filter((s) => s.gameId === 'tichu' && s.id !== 'tichu-1')
    expect(copies).toEqual([{ ...tichuSession(), id: copies[0]?.id }])
    await store.importBackup({ sessions: incoming, players: [] }, 'copy')
    expect(await store.listSessions()).toHaveLength(4)
  })

  it('lässt abweichende Spiele auf Wunsch aus', async () => {
    await store.importBackup({ sessions: incoming, players: [] }, 'skip')
    expect(await rounds()).toEqual([])
    expect(await store.listSessions()).toHaveLength(3)
  })

  it('ändert nichts, wenn das Schreiben mittendrin scheitert', async () => {
    const before = await store.listSessions()
    await expect(
      store.importBackup({ sessions: [skullKingSession(), skullKingSession()], players: [] }, 'replace'),
    ).rejects.toThrow()
    expect(await store.listSessions()).toEqual(before)
  })
})

it('löscht ein Spiel samt Arbeitsdaten', async () => {
  await store.addRound('tichu-1', 0, round(60))
  await store.saveDraft('tichu-1', 1, {})
  await store.deleteSession('tichu-1')
  expect(await Promise.all(db.tables.map((table) => table.count()))).toEqual([0, 0, 0, 0])
})

describe('Spielerverwaltung', () => {
  const custom = registry.catalog.find((game) => game.id === 'custom')
  const start = (...players: string[]) => {
    if (!custom) throw new Error('Freies Spiel fehlt')
    return store.createSession(
      custom,
      players.map((name) => ({ id: name, name })),
      { name: 'Skyjo', lowestWins: true },
    )
  }
  const playersOf = async (id: string) => (await store.getSession(id))?.players.map((player) => player.name)

  it('merkt sich die Namen neuer Spiele einmal und zählt die Spiele', async () => {
    await start('Eva', 'Finn')
    await start('eva', 'Gina')
    await expect(addPlayer(' EVA ')).rejects.toThrow('schon')
    await addPlayer('Hugo')
    expect((await listPlayers()).map(({ name, games }) => [name, games])).toEqual(
      expect.arrayContaining([
        ['Eva', 2],
        ['Finn', 1],
        ['Gina', 1],
        ['Hugo', 0],
      ]),
    )
    expect(await listPlayers()).toHaveLength(4)
  })

  it('benennt auch in allen Spielen um und lässt Punkte und Datum unverändert', async () => {
    const id = await start('Eva', 'Finn')
    await store.addRound(id, 0, { points: { Eva: 3, Finn: 5 } })
    const before = await store.getSession(id)
    await store.renamePlayer('Eva', ' Evelyn ', false)
    expect(await store.getSession(id)).toEqual({
      ...before,
      players: [
        { id: 'Eva', name: 'Evelyn' },
        { id: 'Finn', name: 'Finn' },
      ],
    })
    expect((await names()).sort()).toEqual(['Evelyn', 'Finn'])
  })

  it('führt zwei Personen nur auf Wunsch zusammen und nie, wenn sie miteinander gespielt haben', async () => {
    const first = await start('Tom', 'Finn')
    const second = await start('Thomas', 'Gina')
    await expect(store.renamePlayer('Tom', 'thomas', false)).rejects.toThrow('schon')
    await expect(store.renamePlayer('Tom', 'Finn', true)).rejects.toThrow('im selben Spiel')
    expect(await playersOf(first)).toEqual(['Tom', 'Finn'])
    await store.renamePlayer('Tom', 'thomas', true)
    expect([await playersOf(first), await playersOf(second)]).toEqual([
      ['Thomas', 'Finn'],
      ['Thomas', 'Gina'],
    ])
    expect((await listPlayers()).find((player) => player.name === 'Thomas')?.games).toBe(2)
    expect(await names()).not.toContain('Tom')
  })

  it('warnt auch vor Namen, die nur noch in Spielen stehen', async () => {
    await start('Tom', 'Finn')
    await deletePlayer('tom')
    await addPlayer('Thomas')
    await expect(store.renamePlayer('Thomas', 'Tom', false)).rejects.toThrow('schon')
  })

  it('übernimmt beim Update die Spieler der vorhandenen Spiele', async () => {
    await db.delete()
    const old = new Dexie('board-game-counter')
    old.version(1).stores({ sessions: 'id, updatedAt', undo: '++id, sessionId', drafts: 'sessionId' })
    await old.table('sessions').bulkAdd([tichuSession(), unknownSession()])
    old.close()
    await db.open()
    expect((await names()).sort()).toEqual(['Anna', 'Ben', 'Cleo', 'Dan'])
    expect(await store.listSessions()).toHaveLength(2)
  })
})
