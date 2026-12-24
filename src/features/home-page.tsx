import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { Page } from '../components/page'
import { buttonClass } from '../components/ui/button'
import { openSession } from '../core/open-session'
import type { Session } from '../core/session'
import { listSessions } from '../data/sessions'
import { registry } from '../games/registry'
import { formatDate, resultText, standingsText } from './session-text'

export function HomePage() {
  const sessions = useLiveQuery(listSessions)
  const active = sessions?.filter((session) => session.status === 'active') ?? []
  const finished = sessions?.filter((session) => session.status === 'finished') ?? []

  return (
    <Page title="Punktezähler">
      <section aria-labelledby="new-game">
        <h2 id="new-game" className="mb-2 text-lg font-semibold">
          Neues Spiel
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {registry.catalog.map((game) => (
            <Link
              key={game.id}
              to={`/neu/${game.id}`}
              className="flex min-h-32 flex-col justify-between rounded-2xl bg-primary p-4 text-on-primary active:scale-[0.98]"
            >
              <span className="text-2xl font-bold">{game.name}</span>
              <span className="text-sm">{game.tagline}</span>
            </Link>
          ))}
        </div>
      </section>
      <SessionList title="Laufende Spiele" sessions={active} />
      <SessionList title="Verlauf" sessions={finished} />
      {sessions?.length === 0 && <p className="text-muted">Noch keine Spiele. Wähle oben eines aus.</p>}
      <footer className="mt-auto py-4">
        <Link to="/backup" className={`${buttonClass('secondary')} w-full`}>
          Backup: Export und Import
        </Link>
      </footer>
    </Page>
  )
}

function SessionList({ title, sessions }: { title: string; sessions: Session[] }) {
  if (sessions.length === 0) return null
  return (
    <section aria-label={title}>
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      <ul className="grid grid-cols-1 gap-2">
        {sessions.map((session) => (
          <li key={session.id}>
            <SessionLink session={session} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function SessionLink({ session }: { session: Session }) {
  const opened = openSession(session, registry)
  const rounds = `${session.rounds.length} ${session.rounds.length === 1 ? 'Runde' : 'Runden'}`
  return (
    <Link to={`/spiel/${session.id}`} className="block rounded-2xl bg-surface p-4 active:bg-line">
      <span className="flex justify-between gap-3">
        <span className="truncate font-semibold">{opened.kind === 'ok' ? opened.game.name : session.gameId}</span>
        <span className="shrink-0 text-sm text-muted">{rounds}</span>
      </span>
      {opened.kind === 'ok' ? (
        <>
          {session.status === 'finished' && <span className="block font-medium">{resultText(opened)}</span>}
          <span className="block tabular-nums">{standingsText(opened)}</span>
        </>
      ) : (
        <span className="block font-medium">
          {opened.kind === 'unsupported' ? 'Archiv: Regelwerk nicht unterstützt' : 'Daten ungültig'}
        </span>
      )}
      <span className="block text-sm text-muted">{formatDate(session.updatedAt)}</span>
    </Link>
  )
}
