import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '../components/ui/button'

/** Die neue Version wird erst auf Wunsch aktiv, damit keine Eingabe unterbrochen wird. */
export function UpdatePrompt() {
  const { needRefresh, updateServiceWorker } = useRegisterSW()
  if (!needRefresh[0]) return null
  return (
    <div role="status" className="mx-auto flex max-w-xl items-center justify-between gap-3 bg-surface px-4 py-2">
      <span>Neue Version verfügbar</span>
      <Button onClick={() => void updateServiceWorker(true)}>Aktualisieren</Button>
    </div>
  )
}
