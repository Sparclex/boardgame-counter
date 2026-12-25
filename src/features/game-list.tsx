import { LayoutGrid, List } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Card, CardContent } from '../components/ui/card'
import { Toggle } from '../components/ui/toggle'
import { registry } from '../games/registry'
import { SearchField, matches } from './search'
import { useStoredState } from './use-stored-state'

const VIEWS = [
  { value: 'gallery', label: 'Galerie', Icon: LayoutGrid },
  { value: 'list', label: 'Liste', Icon: List },
]

/** Alle Spiele als Galerie oder Liste. `replace` lässt die Zurück-Geste die aktuelle Seite überspringen. */
export function GameList({ replace = false }: { replace?: boolean }) {
  const [storedView, setView] = useStoredState(localStorage, 'game-view')
  const view = storedView === 'list' ? 'list' : 'gallery'
  const [query, setQuery] = useState('')
  const games = registry.catalog.filter((game) => matches(game.name, query))

  return (
    <>
      <div className="flex items-center gap-2">
        <SearchField label="Spiel suchen" value={query} onChange={setQuery} />
        <div role="group" aria-label="Ansicht" className="flex shrink-0 gap-1">
          {VIEWS.map(({ value, label, Icon }) => (
            <Toggle
              key={value}
              variant="outline"
              className="size-12"
              aria-label={label}
              pressed={view === value}
              onPressedChange={() => setView(value)}
            >
              <Icon className="size-5" />
            </Toggle>
          ))}
        </div>
      </div>
      {games.length === 0 && <p role="status">Kein Spiel gefunden.</p>}
      <ul aria-label="Neues Spiel" className={`grid gap-3 ${view === 'list' ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {games.map((game) => (
          <li key={game.id}>
            <Link to={`/neu/${game.id}`} replace={replace} className="block rounded-xl">
              {view === 'list' ? (
                <Card size="sm" className="active:bg-muted">
                  <CardContent className="flex items-center gap-3">
                    <img src={game.cover} alt="" className="size-14 shrink-0 object-contain" />
                    <span className="truncate text-lg font-bold">{game.name}</span>
                  </CardContent>
                </Card>
              ) : (
                <Card className="active:bg-muted">
                  <CardContent className="grid gap-2">
                    <img src={game.cover} alt="" className="aspect-3/4 w-full object-contain" />
                    <span className="text-center text-lg leading-tight font-bold">{game.name}</span>
                  </CardContent>
                </Card>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
