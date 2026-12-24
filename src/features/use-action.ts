import { useState } from 'react'

/** Führt einen Schreibvorgang aus und macht Fehler sichtbar. Liefert false, wenn er scheitert. */
export function useAction() {
  const [error, setError] = useState<string | null>(null)
  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setError(null)
    try {
      await action()
      return true
    } catch (cause) {
      setError(describeError(cause))
      return false
    }
  }
  return { run, error }
}

export function describeError(cause: unknown): string {
  if (cause instanceof Error && /quota/i.test(`${cause.name} ${cause.message}`)) {
    return 'Der Speicher des Geräts ist voll. Die Änderung wurde nicht gespeichert.'
  }
  const reason = cause instanceof Error ? cause.message : String(cause)
  return `Nicht gespeichert: ${reason}`
}
