import { captureException } from '@sentry/react'
import { useRef, useState } from 'react'

/**
 * Führt einen Schreibvorgang aus und macht Fehler sichtbar. Liefert false, wenn er scheitert.
 * Ein Doppeltipp zählt einmal: Solange ein Vorgang läuft, wird kein zweiter gestartet.
 */
export function useAction() {
  const [error, setError] = useState<string | null>(null)
  const running = useRef(false)
  async function run(action: () => Promise<unknown>): Promise<boolean> {
    if (running.current) return false
    running.current = true
    setError(null)
    try {
      await action()
      return true
    } catch (cause) {
      setError(reportFailure(cause))
      return false
    } finally {
      running.current = false
    }
  }
  return { run, error }
}

/** Meldet unerwartete Fehler an Sentry und liefert den Text für die Anzeige. */
export function reportFailure(cause: unknown): string {
  if (cause instanceof Error && /quota/i.test(`${cause.name} ${cause.message}`)) {
    return 'Der Speicher des Geräts ist voll. Die Änderung wurde nicht gespeichert.'
  }
  // Eigene Meldungen wie «Das Spiel ist beendet.» sind schlichte Error; Dexie und der Browser setzen einen Namen.
  if (!(cause instanceof Error) || cause.name !== 'Error') captureException(cause)
  const reason = cause instanceof Error ? cause.message : String(cause)
  return `Nicht gespeichert: ${reason}`
}
