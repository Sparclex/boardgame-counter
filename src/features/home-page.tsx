import { ChartNoAxesColumn, Plus, Settings } from 'lucide-react'
import { Link } from 'react-router'
import { ActionBar } from '../components/action-bar'
import { Page } from '../components/page'
import { buttonVariants } from '../components/ui/button'
import { listSessions } from '../data/sessions'
import { GameList } from './game-list'
import { History } from './history'
import { Loading } from './loading'
import { SessionList } from './session-list'
import { useSaved } from './use-saved'

export function HomePage() {
  const sessions = useSaved(listSessions)
  if (!sessions) return <Loading />
  const active = sessions.filter((session) => session.status === 'active')
  const finished = sessions.filter((session) => session.status === 'finished')

  return (
    <Page
      title="Punktezähler"
      action={
        <div className="-mr-3 flex">
          <Link to="/statistik" aria-label="Statistik" className={buttonVariants({ variant: 'ghost', size: 'icon' })}>
            <ChartNoAxesColumn className="size-6" />
          </Link>
          <Link
            to="/einstellungen"
            aria-label="Einstellungen"
            className={buttonVariants({ variant: 'ghost', size: 'icon' })}
          >
            <Settings className="size-6" />
          </Link>
        </div>
      }
    >
      {sessions.length === 0 && <GameList />}
      {active.length > 0 && <SessionList title="Laufende Spiele" sessions={active} />}
      <History sessions={finished} />
      {sessions.length > 0 && (
        <ActionBar>
          <Link to="/neu" className={buttonVariants()}>
            <Plus /> Neues Spiel
          </Link>
        </ActionBar>
      )}
    </Page>
  )
}
