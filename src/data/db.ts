import Dexie, { type EntityTable } from 'dexie'
import type { Session } from '../core/session'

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

export const db = new Dexie('board-game-counter') as Dexie & {
  sessions: EntityTable<Session, 'id'>
  undo: EntityTable<UndoEntry, 'id'>
  drafts: EntityTable<Draft, 'sessionId'>
}

// Eine veröffentlichte Version nie ändern: Neue Tabellen oder Indizes brauchen version(n + 1).
db.version(1).stores({
  sessions: 'id, updatedAt',
  undo: '++id, sessionId',
  drafts: 'sessionId',
})
