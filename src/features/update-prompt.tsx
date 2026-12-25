import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Alert, AlertTitle } from '../components/ui/alert'
import { Button } from '../components/ui/button'

/** Die neue Version wird erst auf Wunsch aktiv, damit keine Eingabe unterbrochen wird. */
export function UpdatePrompt() {
  const { needRefresh, updateServiceWorker } = useRegisterSW()
  const [updating, setUpdating] = useState(false)
  if (!needRefresh[0]) return null

  // Das Plugin lädt nur neu, wenn der Service Worker dieser Seite wechselt. Das bleibt aus, wenn die Seite
  // in der ersten Sitzung noch keinen hat oder ein anderes Fenster die neue Version schon aktiviert hat.
  const update = async () => {
    setUpdating(true)
    const reload = () => window.location.reload()
    // Antwortet der Service Worker nicht, erscheint der Hinweis nach dem Neuladen wieder.
    setTimeout(reload, 5000)
    const waiting = (await navigator.serviceWorker.getRegistration())?.waiting
    if (!waiting) return reload()
    waiting.addEventListener('statechange', () => {
      if (waiting.state === 'activated') reload()
    })
    await updateServiceWorker()
  }

  return (
    <Alert role="status" className="mx-auto flex max-w-xl items-center justify-between gap-3">
      <AlertTitle>{updating ? 'Wird aktualisiert …' : 'Neue Version verfügbar'}</AlertTitle>
      <Button disabled={updating} aria-label="Aktualisieren" onClick={() => void update()}>
        {updating ? <LoaderCircle className="animate-spin" /> : 'Aktualisieren'}
      </Button>
    </Alert>
  )
}
