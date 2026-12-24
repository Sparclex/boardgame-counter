import { SCHEMA_VERSION } from './session'

type RawSession = Record<string, unknown>
type Migration = (raw: RawSession) => RawSession

/** Schlüssel n hebt eine Session von schemaVersion n auf n + 1. */
const MIGRATIONS: Record<number, Migration> = {}

export class NewerSchemaError extends Error {
  constructor() {
    super('Diese Daten stammen aus einer neueren App-Version. Bitte zuerst die App aktualisieren.')
  }
}

/** Hebt eine gespeicherte oder importierte Session auf die aktuelle schemaVersion. */
export function migrateSession(raw: unknown, migrations = MIGRATIONS, target: number = SCHEMA_VERSION): unknown {
  if (typeof raw !== 'object' || raw === null) return raw
  let current = raw as RawSession
  let version = current.schemaVersion
  // Ohne gültige Version lehnt das Session-Schema die Daten ab.
  if (typeof version !== 'number' || !Number.isInteger(version)) return raw
  if (version > target) throw new NewerSchemaError()
  while (version < target) {
    const migrate = migrations[version]
    if (!migrate) throw new Error(`Für Datenversion ${version} gibt es keine Migration.`)
    version += 1
    current = { ...migrate(current), schemaVersion: version }
  }
  return current
}
