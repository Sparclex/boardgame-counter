import { useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import { ErrorBoundary } from './features/error-boundary'
import { GameSettingsPage } from './features/game-settings-page'
import { HomePage } from './features/home-page'
import { NewGamePage } from './features/new-game-page'
import { NotFound } from './features/not-found'
import { PlayersPage } from './features/players-page'
import { RoundPage } from './features/round-page'
import { SessionPage } from './features/session-page'
import { SettingsPage } from './features/settings-page'
import { SetupPage } from './features/setup-page'
import { StatisticsPage } from './features/statistics-page'
import { UpdatePrompt } from './features/update-prompt'

/** Neue Seiten beginnen oben; der Browser behält sonst die alte Scrollposition. */
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    // Ohne Rückgabe: In neuen Browsern liefert scrollTo ein Promise, das React als Cleanup aufriefe.
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <ScrollToTop />
        <UpdatePrompt />
        <Routes>
          <Route index element={<HomePage />} />
          <Route path="neu" element={<NewGamePage />} />
          <Route path="neu/:gameId" element={<SetupPage />} />
          <Route path="spiel/:sessionId" element={<SessionPage />} />
          <Route path="spiel/:sessionId/runde/:roundNumber" element={<RoundPage />} />
          <Route path="statistik" element={<StatisticsPage />} />
          <Route path="einstellungen" element={<SettingsPage />} />
          <Route path="einstellungen/spiele" element={<GameSettingsPage />} />
          <Route path="einstellungen/spieler" element={<PlayersPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
