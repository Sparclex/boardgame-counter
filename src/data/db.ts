import { captureException } from '@sentry/react'
import Dexie, { type EntityTable, type Transaction } from 'dexie'
import { nameKey, type Session } from '../core/session'

export interface UndoEntry {
  id: number
  sessionId: string
  /** Was rückgängig gemacht wird, z. B. «Runde 3 eingetragen». */
  label: string
  rounds: unknown[]
  status: Session['status']
}

/** Zwischenstand der nächsten, noch nicht eingetragenen Runde. */
export interface Draft {
  sessionId: string
  roundIndex: number
  value: unknown
}

/** Eintrag der Spielerverwaltung. Die Spiele speichern ihre Namen selbst und gehören über den Namen dazu. */
export interface KnownPlayer {
  /** nameKey des Namens. */
  key: string
  name: string
}

export const db = new Dexie('board-game-counter') as Dexie & {
  sessions: EntityTable<Session, 'id'>
  undo: EntityTable<UndoEntry, 'id'>
  drafts: EntityTable<Draft, 'sessionId'>
  players: EntityTable<KnownPlayer, 'key'>
}

// Eine veröffentlichte Version nie ändern: Neue Tabellen oder Indizes brauchen version(n + 1).
db.version(1).stores({
  sessions: 'id, updatedAt',
  undo: '++id, sessionId',
  drafts: 'sessionId',
})
db.version(2)
  .stores({ players: 'key' })
  .upgrade(async (transaction) => {
    const sessions = await transaction.table<Session>('sessions').toArray()
    const names = sessions.flatMap((session) => session.players.map((player) => player.name))
    await transaction.table<KnownPlayer>('players').bulkPut(names.map((name) => ({ key: nameKey(name), name })))
  })

/** Länger braucht selbst ein langsames Telefon nicht für ein einzelnes Spiel. */
const PATIENCE_MS = 2000
const CONNECTION_LOST = ['AbortError', 'DatabaseClosedError', 'TimeoutError']

/** Der Speicher blieb auch nach einer neuen Verbindung stumm. */
class StorageLostError extends Error {
  override name = 'StorageLostError'
}

/**
 * Führt `work` in einer Transaktion über alle Tabellen aus. Telefone kappen die Verbindung zur Datenbank im
 * Hintergrund: Zugriffe brechen dann ab oder melden sich nie mehr. In beiden Fällen verbindet sich die App neu
 * und versucht es ein zweites Mal. Der erste Versuch ist vorher abgebrochen, es wird also nichts doppelt geschrieben.
 */
export async function access<T>(mode: 'r' | 'rw', work: () => Promise<T>): Promise<T> {
  try {
    return await attempt(mode, work, PATIENCE_MS)
  } catch (cause) {
    if (!isConnectionLost(cause)) throw cause
    captureException(cause)
    db.close({ disableAutoOpen: false })
  }
  try {
    // Lesen darf jetzt dauern: Tausend Spiele auf einem langsamen Gerät sind kein Hänger.
    return await attempt(mode, work, mode === 'rw' ? PATIENCE_MS : undefined)
  } catch (cause) {
    // Eigener Name, weil liveQuery einen AbortError verschluckt und die Seite dann leer bliebe.
    if (isConnectionLost(cause))
      throw new StorageLostError('Der Speicher antwortet nicht. Lade die App neu.', { cause })
    throw cause
  }
}

/** Ein voller Speicher bricht die Transaktion ebenfalls ab; dagegen hilft keine neue Verbindung. */
const isConnectionLost = (cause: unknown) =>
  cause instanceof Error && CONNECTION_LOST.includes(cause.name) && !/quota/i.test(cause.message)

function attempt<T>(mode: 'r' | 'rw', work: () => Promise<T>, patience?: number): Promise<T> {
  let transaction: Transaction | null = null
  let expired = false
  const result = db.transaction(mode, db.tables, () => {
    // Die Verbindung kam erst nach Ablauf der Frist zustande.
    if (expired) throw new Dexie.AbortError()
    transaction = Dexie.currentTransaction
    return work()
  })
  if (patience === undefined) return result
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      expired = true
      try {
        transaction?.abort()
      } catch (cause) {
        // Schon abgeschlossen, nur die Rückmeldung fehlt: Ein zweiter Versuch könnte doppelt schreiben.
        reject(new StorageLostError('Der Speicher antwortet nicht. Lade die App neu.', { cause }))
        return
      }
      reject(new Dexie.TimeoutError('Die Datenbank antwortet nicht.'))
    }, patience)
    result.then(resolve, reject).finally(() => clearTimeout(timer))
  })
}
