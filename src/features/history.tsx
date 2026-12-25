import { Button } from '../components/ui/button'
import { Toggle } from '../components/ui/toggle'
import type { Session } from '../core/session'
import { registry } from '../games/registry'
import { SearchField, matches } from './search'
import { SessionList } from './session-list'
import { useStoredState } from './use-stored-state'

/** Beendete Spiele, nach Spiel und Spielernamen filterbar. Der Filter gilt, bis die App geschlossen wird. */
export function History({ sessions }: { sessions: Session[] }) {
  const [query, setQuery] = useStoredState(sessionStorage, 'history-query')
  const [storedGame, setGame] = useStoredState(sessionStorage, 'history-game')

  const games = new Map(
    sessions.map(({ gameId }) => [gameId, registry.catalog.find((game) => game.id === gameId)?.name ?? gameId]),
  )
  // Das letzte Spiel dieser Art kann inzwischen gelöscht sein.
  const game = games.has(storedGame) ? storedGame : ''
  const shown = sessions.filter(
    (session) =>
      (game === '' || session.gameId === game) &&
      matches(session.players.map((player) => player.name).join(' '), query),
  )
  if (sessions.length === 0) return null

  return (
    <SessionList title="Verlauf" sessions={shown}>
      {(sessions.length > 1 || query !== '') && (
        <div role="search" aria-label="Verlauf filtern" className="mb-3 grid grid-cols-1 gap-2">
          <SearchField label="Spieler suchen" value={query} onChange={setQuery} />
          {games.size > 1 && (
            <div role="group" aria-label="Spiel" className="flex flex-wrap gap-2">
              {[['', 'Alle'] as const, ...games].map(([id, name]) => (
                <Toggle key={id} variant="outline" pressed={game === id} onPressedChange={() => setGame(id)}>
                  {name}
                </Toggle>
              ))}
            </div>
          )}
        </div>
      )}
      {shown.length === 0 && (
        <div className="grid gap-2">
          <p role="status">Kein Spiel gefunden.</p>
          <Button
            variant="outline"
            onClick={() => {
              setQuery('')
              setGame('')
            }}
          >
            Filter zurücksetzen
          </Button>
        </div>
      )}
    </SessionList>
  )
}
