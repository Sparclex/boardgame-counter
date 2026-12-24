import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { Page } from '../components/page'
import { registry } from '../games/registry'

export function NewGamePage() {
  return (
    <Page title="Neues Spiel" subtitle="Was spielt ihr?" back="/">
      <ul className="grid grid-cols-1 gap-3">
        {registry.catalog.map((game) => (
          <li key={game.id}>
            {/* replace: Die Zurück-Geste führt aus dem Spiel auf die Startseite, nicht in die Auswahl. */}
            <Link
              to={`/neu/${game.id}`}
              replace
              className="flex items-center gap-4 rounded-2xl bg-surface p-4 active:bg-line"
            >
              <img src={game.cover} alt="" className="size-20 shrink-0 rounded-xl" />
              <span className="min-w-0 flex-1">
                <span className="block text-xl font-bold">{game.name}</span>{' '}
                <span className="block text-muted">{game.tagline}</span>
              </span>
              <ChevronRight className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  )
}
