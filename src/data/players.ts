import { nameKey } from '../core/session'
import { access, db, type KnownPlayer } from './db'
import { listSessions, rememberPlayers } from './sessions'

export interface PlayerEntry extends KnownPlayer {
  /** Anzahl gespeicherter Spiele, auch laufender. */
  games: number
}

/** Alle Einträge der Spielerverwaltung, zuletzt gespielte zuerst. */
export async function listPlayers(): Promise<PlayerEntry[]> {
  // Gemeinsam starten: Nach zwei Abfragen nacheinander schliesst der Browser die Transaktion, bevor der Aufrufer
  // weiterliest («Transaction committed too early»).
  const [players, sessions] = await Promise.all([db.players.toArray(), listSessions()])
  const entries = new Map(players.map((player) => [player.key, { ...player, games: 0 }]))
  const played = new Set<PlayerEntry>()
  for (const session of sessions) {
    for (const player of session.players) {
      const entry = entries.get(nameKey(player.name))
      if (!entry) continue
      entry.games += 1
      played.add(entry)
    }
  }
  return [...played.union(new Set(entries.values()))]
}

export function addPlayer(name: string): Promise<void> {
  return access('rw', async () => {
    if (await db.players.get(nameKey(name))) throw new Error('Diesen Namen gibt es schon.')
    await rememberPlayers([name])
  })
}

/** Entfernt nur den Eintrag. Gespeicherte Spiele behalten den Namen. */
export function deletePlayer(key: string): Promise<void> {
  return access('rw', () => db.players.delete(key))
}
