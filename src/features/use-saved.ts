import { useLiveQuery } from 'dexie-react-hooks'
import { access } from '../data/db'

/** Liest gespeicherte Daten und hält sie aktuell; undefined, solange sie laden. */
export function useSaved<T>(read: () => Promise<T>, deps: unknown[] = []): T | undefined {
  return useLiveQuery(async () => access('r', read), deps)
}
