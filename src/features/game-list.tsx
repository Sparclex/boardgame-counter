import { Link } from 'react-router'
import { Card, CardContent } from '../components/ui/card'
import { registry } from '../games/registry'

/** Alle Spiele als Bild. `replace` lässt die Zurück-Geste die aktuelle Seite überspringen. */
export function GameList({ replace = false }: { replace?: boolean }) {
  return (
    <ul aria-label="Neues Spiel" className="grid grid-cols-2 gap-3">
      {registry.catalog.map((game) => (
        <li key={game.id}>
          <Link to={`/neu/${game.id}`} replace={replace} className="block rounded-xl">
            <Card className="active:bg-muted">
              <CardContent>
                <img src={game.cover} alt={game.name} className="aspect-3/4 w-full object-contain" />
              </CardContent>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  )
}
