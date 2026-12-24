import { planImport } from '../core/backup'
import type { RegisteredGame } from '../core/game'
import { migrateSession } from '../core/migrations'
import { openSession, type OpenedSession } from '../core/open-session'
import { SCHEMA_VERSION, sessionSchema, type Player, type Session } from '../core/session'
import { registry } from '../games/registry'
import { db, type UndoEntry } from './db'

const UNDO_LIMIT = 20

const read = (raw: unknown): Session => sessionSchema.parse(migrateSession(raw))
const now = () => new Date().toISOString()

export async function listSessions(): Promise<Session[]> {
  return (await db.sessions.orderBy('updatedAt').reverse().toArray()).map(read)
}

export async function getSession(id: string): Promise<Session | undefined> {
  const raw = await db.sessions.get(id)
  return raw && read(raw)
}

export async function createSession(game: RegisteredGame, players: Player[], config: unknown): Promise<string> {
  const timestamp = now()
  const session = sessionSchema.parse({
    id: crypto.randomUUID(),
    gameId: game.id,
    rulesVersion: game.rulesVersion,
    schemaVersion: SCHEMA_VERSION,
    createdAt: timestamp,
    updatedAt: timestamp,
    status: 'active',
    players,
    config,
    rounds: [],
  } satisfies Session)
  requirePlayable(session)
  await db.sessions.add(session)
  return session.id
}

function requirePlayable(session: Session): OpenedSession {
  const opened = openSession(session, registry)
  if (opened.kind === 'invalid') throw new Error(opened.problems.join(' '))
  if (opened.kind === 'unsupported') throw new Error('Dieses Regelwerk kennt die App nicht.')
  return opened
}

type Change = { label: string } & ({ rounds: unknown[] } | { status: Session['status'] })

/** Liest, prüft und schreibt in einer Transaktion und merkt sich den vorigen Stand für Undo. */
function changeSession(id: string, change: (session: Session) => Change): Promise<void> {
  return db.transaction('rw', db.sessions, db.undo, db.drafts, async () => {
    const session = await getSession(id)
    if (!session) throw new Error('Dieses Spiel gibt es nicht mehr.')
    const before = requirePlayable(session)
    const { label, ...changed } = change(session)
    const next: Session = { ...session, ...changed, updatedAt: now() }
    if ('rounds' in changed) {
      const isOver = requirePlayable(next).gameStatus.state === 'finished'
      const endedEarly = session.status === 'finished' && before.gameStatus.state === 'active'
      next.status = isOver || endedEarly ? 'finished' : 'active'
      if (changed.rounds.length > session.rounds.length) await db.drafts.delete(id)
    }
    await db.undo.add({ sessionId: id, label, rounds: session.rounds, status: session.status })
    const entries = await db.undo.where('sessionId').equals(id).primaryKeys()
    await db.undo.bulkDelete(entries.sort((a, b) => a - b).slice(0, -UNDO_LIMIT))
    await db.sessions.put(next)
  })
}

/** `roundIndex` ist die erwartete Position; so legt ein doppelter Tipp keine zweite Runde an. */
export function addRound(id: string, roundIndex: number, round: unknown): Promise<void> {
  return changeSession(id, (session) => {
    if (session.status === 'finished') throw new Error('Das Spiel ist beendet.')
    if (session.rounds.length !== roundIndex) throw new Error('Diese Runde wurde bereits eingetragen.')
    return { label: `Runde ${roundIndex + 1} eingetragen`, rounds: [...session.rounds, round] }
  })
}

export function updateRound(id: string, roundIndex: number, round: unknown): Promise<void> {
  return changeSession(id, (session) => {
    if (roundIndex >= session.rounds.length) throw new Error('Diese Runde gibt es nicht mehr.')
    return { label: `Runde ${roundIndex + 1} korrigiert`, rounds: session.rounds.with(roundIndex, round) }
  })
}

export function deleteLastRound(id: string): Promise<void> {
  return changeSession(id, (session) => {
    if (session.rounds.length === 0) throw new Error('Es gibt keine Runde zum Löschen.')
    return { label: `Runde ${session.rounds.length} gelöscht`, rounds: session.rounds.slice(0, -1) }
  })
}

export function setStatus(id: string, status: Session['status']): Promise<void> {
  return changeSession(id, () => ({ label: status === 'finished' ? 'Spiel beendet' : 'Spiel fortgesetzt', status }))
}

export function getLastChange(id: string): Promise<UndoEntry | undefined> {
  return db.undo.where('sessionId').equals(id).last()
}

export function undoLastChange(id: string): Promise<void> {
  return db.transaction('rw', db.sessions, db.undo, async () => {
    const entry = await getLastChange(id)
    const session = await getSession(id)
    if (!entry || !session) throw new Error('Es gibt nichts rückgängig zu machen.')
    await db.sessions.put({ ...session, rounds: entry.rounds, status: entry.status, updatedAt: now() })
    await db.undo.delete(entry.id)
  })
}

export function deleteSession(id: string): Promise<void> {
  return db.transaction('rw', db.sessions, db.undo, db.drafts, async () => {
    await db.sessions.delete(id)
    await db.undo.where('sessionId').equals(id).delete()
    await db.drafts.delete(id)
  })
}

export async function getDraft(sessionId: string, roundIndex: number): Promise<unknown> {
  const draft = await db.drafts.get(sessionId)
  return draft?.roundIndex === roundIndex ? draft.value : undefined
}

export async function saveDraft(sessionId: string, roundIndex: number, value: unknown): Promise<void> {
  await db.transaction('rw', db.sessions, db.drafts, async () => {
    // Nach dem Eintragen der Runde darf kein verspäteter Zwischenstand liegen bleiben.
    const session = await db.sessions.get(sessionId)
    if (session?.rounds.length === roundIndex) await db.drafts.put({ sessionId, roundIndex, value })
  })
}

/** copy und skip gelten für Spiele, die es lokal mit anderem Inhalt schon gibt. */
export type ImportMode = 'copy' | 'skip' | 'replace'

/** Schreibt alles oder nichts. `sessions` stammt aus parseBackup und ist geprüft. */
export function importSessions(sessions: Session[], mode: ImportMode): Promise<void> {
  return db.transaction('rw', db.sessions, db.undo, db.drafts, async () => {
    if (mode === 'replace') {
      await Promise.all([db.sessions.clear(), db.undo.clear(), db.drafts.clear()])
      await db.sessions.bulkAdd(sessions)
      return
    }
    const plan = planImport(await listSessions(), sessions)
    await db.sessions.bulkAdd(plan.added)
    if (mode === 'copy') {
      await db.sessions.bulkAdd(plan.conflicting.map((session) => ({ ...session, id: crypto.randomUUID() })))
    }
  })
}
