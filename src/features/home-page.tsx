import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, Crown, Plus, Settings } from 'lucide-react'
import { Link } from 'react-router'
import { formatPoints } from '../components/format'
import { Page } from '../components/page'
import { ActionBar } from '../components/action-bar'
import { buttonVariants } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { openSession, type OpenedSession } from '../core/open-session'
import type { Session } from '../core/session'
import { listSessions } from '../data/sessions'
import { registry } from '../games/registry'
import { GameList } from './game-list'
import { formatDate, outcome } from './session-text'

/** So viele Zeilen zeigt eine Karte; der Rest steht im Spiel selbst. */
const MAX_ROWS = 4

export function HomePage() {
  const sessions = useLiveQuery(listSessions)
  const active = sessions?.filter((session) => session.status === 'active') ?? []
  const finished = sessions?.filter((session) => session.status === 'finished') ?? []

  return (
    <Page
      title="Punktezähler"
      action={
        <Link
          to="/einstellungen"
          aria-label="Einstellungen"
          className={buttonVariants({ variant: 'ghost', size: 'icon', className: '-mr-3' })}
        >
          <Settings className="size-6" />
        </Link>
      }
    >
      {sessions?.length === 0 && <GameList />}
      <SessionList title="Laufende Spiele" sessions={active} />
      <SessionList title="Verlauf" sessions={finished} />
      {sessions && sessions.length > 0 && (
        <ActionBar>
          <Link to="/neu" className={buttonVariants()}>
            <Plus /> Neues Spiel
          </Link>
        </ActionBar>
      )}
    </Page>
  )
}

function SessionList({ title, sessions }: { title: string; sessions: Session[] }) {
  if (sessions.length === 0) return null
  return (
    <section aria-label={title}>
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      <ul className="grid grid-cols-1 gap-3">
        {sessions.map((session) => (
          <li key={session.id}>
            <SessionCard session={session} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function SessionCard({ session }: { session: Session }) {
  const opened = openSession(session, registry)
  const playable = opened.kind === 'ok'
  const isFinished = session.status === 'finished'
  const rounds = `${session.rounds.length} ${session.rounds.length === 1 ? 'Runde' : 'Runden'}`

  return (
    <Link to={`/spiel/${session.id}`} className="block rounded-xl">
      <Card className="gap-0 px-4 active:bg-muted">
        <span className="flex items-center gap-3">
          {playable ? (
            <img src={opened.game.cover} alt="" className="size-14 shrink-0 object-contain" />
          ) : (
            <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-muted">
              <Archive className="size-7" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-lg font-bold">{playable ? opened.game.name : session.gameId}</span>{' '}
              <span className="shrink-0 text-sm text-muted-foreground">{rounds}</span>
            </span>{' '}
            <span className="block text-sm text-muted-foreground">{formatDate(session.updatedAt)}</span>
          </span>
        </span>{' '}
        {playable ? (
          <Standings opened={opened} isFinished={isFinished} />
        ) : (
          <span className="mt-3 block border-t border-border pt-3">
            {opened.kind === 'unsupported' ? 'Archiv: Regelwerk nicht unterstützt' : 'Daten ungültig'}
          </span>
        )}
      </Card>
    </Link>
  )
}

function Standings({ opened, isFinished }: { opened: OpenedSession; isFinished: boolean }) {
  const { standings, session } = opened
  const label = outcome(opened)
  const rows = standings.length > MAX_ROWS ? standings.slice(0, MAX_ROWS - 1) : standings
  return (
    <span className="mt-3 block border-t border-border pt-3">
      {isFinished && label !== 'Sieg' && <span className="mb-1 block text-sm text-muted-foreground">{label}</span>}
      {rows.map((standing) => {
        // Vor der ersten Runde liegt niemand vorne.
        const leads = standing.rank === 1 && session.rounds.length > 0
        return (
          <span key={standing.id} className={`flex gap-3 py-0.5 ${leads ? 'font-bold' : ''}`}>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              {standing.label}
              {isFinished && label === 'Sieg' && leads && (
                <>
                  <Crown className="ml-2 inline size-5 align-text-bottom text-team-b" />
                  <span className="sr-only"> gewinnt</span>
                </>
              )}
            </span>{' '}
            <span className="shrink-0 tabular-nums">{formatPoints(standing.points)}</span>{' '}
          </span>
        )
      })}
      {rows.length < standings.length && (
        <span className="block py-0.5 text-sm text-muted-foreground">und {standings.length - rows.length} weitere</span>
      )}
    </span>
  )
}
