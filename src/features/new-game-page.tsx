import { Page } from '../components/page'
import { GameList } from './game-list'

export function NewGamePage() {
  return (
    <Page title="Neues Spiel" back="/">
      {/* Die Zurück-Geste führt aus dem Spiel auf die Startseite, nicht in die Auswahl. */}
      <GameList replace />
    </Page>
  )
}
