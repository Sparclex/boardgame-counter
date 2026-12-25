import { Button } from '../components/ui/button'
import { groupOf } from '../core/open-session'
import type { Session } from '../core/session'
import { registry } from '../games/registry'
import { GameFilter } from './game-filter'
import { SearchField, matches } from './search'
import { SessionList } from './session-list'
import { useStoredState } from './use-stored-state'

/** Beendete Spiele, nach Spiel und Spielernamen filterbar. Der Filter gilt, bis die App geschlossen wird. */
export function History({ sessions }: { sessions: Session[] }) {
  const [query, setQuery] = useStoredState(sessionStorage, 'history-query')
  const [storedGame, setGame] = useStoredState(sessionStorage, 'history-game')

  const entries = sessions.map((session) => ({ session, group: groupOf(session, registry) }))
  const games = new Map(entries.map(({ group }) => [group.id, group]))
  // Das letzte Spiel dieser Art kann inzwischen gelöscht sein.
  const game = games.has(storedGame) ? storedGame : ''
  const shown = entries
    .filter(
      ({ session, group }) =>
        (game === '' || group.id === game) && matches(session.players.map((player) => player.name).join(' '), query),
    )
    .map(({ session }) => session)
  if (sessions.length === 0) return null

  return (
    <SessionList title="Verlauf" sessions={shown}>
      {(sessions.length > 1 || query !== '') && (
        <div role="search" aria-label="Verlauf filtern" className="mb-3 grid grid-cols-1 gap-2">
          <SearchField label="Spieler suchen" value={query} onChange={setQuery} />
          {games.size > 1 && <GameFilter groups={[...games.values()]} value={game} onChange={setGame} />}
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
