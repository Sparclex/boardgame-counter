import { useRegisterSW } from 'virtual:pwa-register/react'
import { Alert, AlertTitle } from '../components/ui/alert'
import { Button } from '../components/ui/button'

/** Die neue Version wird erst auf Wunsch aktiv, damit keine Eingabe unterbrochen wird. */
export function UpdatePrompt() {
  const { needRefresh, updateServiceWorker } = useRegisterSW()
  if (!needRefresh[0]) return null
  return (
    <Alert role="status" className="mx-auto flex max-w-xl items-center justify-between gap-3">
      <AlertTitle>Neue Version verfügbar</AlertTitle>
      <Button onClick={() => void updateServiceWorker(true)}>Aktualisieren</Button>
    </Alert>
  )
}
