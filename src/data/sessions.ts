import { planImport, type Backup } from '../core/backup'
import type { RegisteredGame } from '../core/game'
import { migrateSession } from '../core/migrations'
import { openSession, type OpenedSession } from '../core/open-session'
import { SCHEMA_VERSION, nameKey, sessionSchema, type Player, type Session } from '../core/session'
import { registry } from '../games/registry'
import { access, db, type UndoEntry } from './db'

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
  await access('rw', async () => {
    await db.sessions.add(session)
    await rememberPlayers(players.map((player) => player.name))
  })
  return session.id
}

/**
 * Nimmt neue Namen in die Spielerverwaltung auf. Nur als letzter Schritt einer Transaktion: Danach schliesst sie der
 * Browser.
 */
export async function rememberPlayers(names: string[]): Promise<void> {
  const known = new Set(await db.players.toCollection().primaryKeys())
  const added = names.map((name) => ({ key: nameKey(name), name: name.trim() })).filter(({ key }) => !known.has(key))
  await db.players.bulkPut(added)
}

/**
 * Benennt jemanden in der Spielerverwaltung und in allen Spielen um. Gibt es den neuen Namen schon, gehören die
 * Spiele danach derselben Person, in der vorhandenen Schreibweise; das verlangt `merge`. Ohne Frist wie der Import,
 * weil es alle Spiele betrifft.
 */
export function renamePlayer(from: string, to: string, merge: boolean): Promise<void> {
  const oldKey = nameKey(from)
  const newKey = nameKey(to)
  return db.transaction('rw', db.sessions, db.players, async () => {
    if (!(await db.players.get(oldKey))) throw new Error('Diese Person gibt es nicht mehr.')
    const sessions = await listSessions()
    let name = to.trim()
    const plays = (session: Session, key: string) => session.players.some((player) => nameKey(player.name) === key)
    if (newKey !== oldKey) {
      const taken =
        (await db.players.get(newKey)) ??
        sessions.flatMap((session) => session.players).find((player) => nameKey(player.name) === newKey)
      if (taken && !merge) throw new Error('Diesen Namen gibt es schon.')
      name = taken?.name ?? name
      if (sessions.some((session) => plays(session, oldKey) && plays(session, newKey))) {
        throw new Error('Die beiden haben im selben Spiel gespielt und sind darum nicht dieselbe Person.')
      }
    }
    const changed = sessions
      .filter((session) => plays(session, oldKey) || plays(session, newKey))
      .map((session) => ({
        ...session,
        players: session.players.map((player) =>
          [oldKey, newKey].includes(nameKey(player.name)) ? { ...player, name } : player,
        ),
      }))
    await db.sessions.bulkPut(changed)
    await db.players.delete(oldKey)
    await db.players.put({ key: newKey, name })
  })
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
  return access('rw', async () => {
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
  return access('rw', async () => {
    const entry = await getLastChange(id)
    const session = await getSession(id)
    if (!entry || !session) throw new Error('Es gibt nichts rückgängig zu machen.')
    await db.sessions.put({ ...session, rounds: entry.rounds, status: entry.status, updatedAt: now() })
    await db.undo.delete(entry.id)
  })
}

export function deleteSession(id: string): Promise<void> {
  return access('rw', async () => {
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
  await access('rw', async () => {
    // Nach dem Eintragen der Runde darf kein verspäteter Zwischenstand liegen bleiben.
    const session = await db.sessions.get(sessionId)
    if (session?.rounds.length === roundIndex) await db.drafts.put({ sessionId, roundIndex, value })
  })
}

/** copy und skip gelten für Spiele, die es lokal mit anderem Inhalt schon gibt. */
export type ImportMode = 'copy' | 'skip' | 'replace'

/** Schreibt alles oder nichts. Das Backup stammt aus parseBackup und ist geprüft. */
export function importBackup(
  { sessions, players }: Pick<Backup, 'sessions' | 'players'>,
  mode: ImportMode,
): Promise<void> {
  return db.transaction('rw', db.tables, async () => {
    if (mode === 'replace') {
      await Promise.all(db.tables.map((table) => table.clear()))
      await db.sessions.bulkAdd(sessions)
      await rememberPlayers(players)
      return
    }
    const plan = planImport(await listSessions(), sessions)
    await db.sessions.bulkAdd(plan.added)
    if (mode === 'copy') {
      await db.sessions.bulkAdd(plan.conflicting.map((session) => ({ ...session, id: crypto.randomUUID() })))
    }
    await rememberPlayers(players)
  })
}
