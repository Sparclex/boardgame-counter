import { useEffect, useState } from 'react'
import { Button } from '../components/ui/button'

/** Bleibt kurz unsichtbar, damit die Seite beim Wechsel nicht flackert. */
export function Loading() {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 700)
    return () => clearTimeout(timer)
  }, [])
  if (!visible) return null
  return (
    <main className="mx-auto grid max-w-xl gap-4 p-6">
      <p role="status" className="text-lg">
        Wird geladen …
      </p>
      <Button variant="outline" onClick={() => location.reload()}>
        Neu laden
      </Button>
    </main>
  )
}
