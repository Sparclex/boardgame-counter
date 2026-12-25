import { captureReactException } from '@sentry/react'
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '../components/ui/button'

/** Fängt auch Lesefehler der Datenbank ab, die useLiveQuery beim Rendern wirft. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    captureReactException(error, info)
  }

  override render() {
    if (!this.state.error) return this.props.children
    return (
      <main role="alert" className="mx-auto grid max-w-xl gap-4 p-6">
        <h1 className="text-2xl font-bold">Etwas ist schiefgelaufen</h1>
        <p>Gespeicherte Spiele bleiben auf dem Gerät erhalten.</p>
        <p className="text-sm text-muted-foreground">{this.state.error.message}</p>
        <Button onClick={() => location.assign(import.meta.env.BASE_URL)}>Neu laden</Button>
      </main>
    )
  }
}
