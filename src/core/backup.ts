import { z } from 'zod'
import { migrateSession } from './migrations'
import { openSession } from './open-session'
import type { GameRegistry } from './registry'
import { playerSchema, sessionSchema, type Session } from './session'

export const BACKUP_FORMAT = 'board-game-counter-backup'
export const BACKUP_FORMAT_VERSION = 2
/** Reicht für Tausende Spiele: Ein eigener Export muss immer wieder importierbar sein. */
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024

const backupHeaderSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  formatVersion: z.number().int(),
})
const contents = {
  format: z.literal(BACKUP_FORMAT),
  exportedAt: z.iso.datetime(),
  sessions: z.array(z.unknown()).max(10_000),
}
const backupSchema = z.discriminatedUnion('formatVersion', [
  z.strictObject({ ...contents, formatVersion: z.literal(1) }),
  z.strictObject({
    ...contents,
    formatVersion: z.literal(BACKUP_FORMAT_VERSION),
    players: z.array(playerSchema.shape.name).max(100_000),
  }),
])

export interface Backup {
  exportedAt: string
  sessions: Session[]
  /** Namen der Spielerverwaltung. */
  players: string[]
}

/** Meldung, die dem Nutzer so angezeigt werden darf. */
export class BackupError extends Error {}

export function createBackup({ exportedAt, sessions, players }: Backup): string {
  return JSON.stringify({ format: BACKUP_FORMAT, formatVersion: BACKUP_FORMAT_VERSION, exportedAt, sessions, players })
}

/**
 * Liest eine Backup-Datei. Ein einziger Fehler lehnt die ganze Datei ab.
 * Unbekannte Spiele und Regelversionen bleiben erhalten; sie werden zum Archiv.
 */
export function parseBackup(text: string, registry: GameRegistry): Backup {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new BackupError('Die Datei ist kein gültiges JSON.')
  }
  const header = backupHeaderSchema.safeParse(json)
  if (!header.success) throw new BackupError('Die Datei ist kein Backup dieser App.')
  if (header.data.formatVersion > BACKUP_FORMAT_VERSION) {
    throw new BackupError('Das Backup stammt aus einer neueren App-Version. Bitte zuerst die App aktualisieren.')
  }
  const backup = backupSchema.safeParse(json)
  if (!backup.success) throw new BackupError('Das Backup ist beschädigt.')

  const sessions = backup.data.sessions.map((raw, index) => parseSession(raw, index + 1, registry))
  if (new Set(sessions.map((session) => session.id)).size !== sessions.length) {
    throw new BackupError('Das Backup enthält dasselbe Spiel mehrfach.')
  }
  // Version 1 kannte keine Spielerverwaltung.
  const players =
    backup.data.formatVersion === 1
      ? sessions.flatMap((session) => session.players.map((player) => player.name))
      : backup.data.players
  return { exportedAt: backup.data.exportedAt, sessions, players }
}

function parseSession(raw: unknown, position: number, registry: GameRegistry): Session {
  let migrated: unknown
  try {
    migrated = migrateSession(raw)
  } catch (error) {
    throw new BackupError(`Spiel ${position}: ${error instanceof Error ? error.message : 'Migration fehlgeschlagen.'}`)
  }
  const session = sessionSchema.safeParse(migrated)
  if (!session.success) throw new BackupError(`Spiel ${position} ist beschädigt.`)
  const opened = openSession(session.data, registry)
  if (opened.kind === 'invalid') {
    throw new BackupError(`Spiel ${position} enthält ungültige Daten. ${opened.problems[0] ?? ''}`.trim())
  }
  return session.data
}

export interface ImportPlan {
  added: Session[]
  /** Bereits vorhanden, auch als früher importierte Kopie. */
  identical: Session[]
  /** Gleiche ID, anderer Inhalt. */
  conflicting: Session[]
}

/** Vergleicht ein Backup mit den gespeicherten Spielen, ohne etwas zu ändern. */
export function planImport(existing: Session[], incoming: Session[]): ImportPlan {
  const ids = new Set(existing.map((session) => session.id))
  const contents = new Set(existing.map(contentOf))
  const plan: ImportPlan = { added: [], identical: [], conflicting: [] }
  for (const session of incoming) {
    if (!ids.has(session.id)) plan.added.push(session)
    else if (contents.has(contentOf(session))) plan.identical.push(session)
    else plan.conflicting.push(session)
  }
  return plan
}

/** Inhalt ohne ID, unabhängig von der Reihenfolge der Schlüssel. */
function contentOf(session: Session): string {
  return JSON.stringify({ ...session, id: null }, (_key, value: unknown) =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  )
}
