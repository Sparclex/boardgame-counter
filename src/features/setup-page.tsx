import { useNavigate, useParams } from 'react-router'
import { Page } from '../components/page'
import { Problems } from '../components/ui/problems'
import type { Player } from '../core/session'
import { createSession } from '../data/sessions'
import { registry } from '../games/registry'
import { NotFound } from './not-found'
import { useAction } from './use-action'

export function SetupPage() {
  const { gameId } = useParams()
  const navigate = useNavigate()
  const { run, error } = useAction()
  const game = registry.catalog.find((entry) => entry.id === gameId)
  if (!game) return <NotFound />

  function create(players: Player[], config: unknown) {
    if (!game) return
    void run(async () => {
      const id = await createSession(game, players, config)
      // Bittet den Browser, die Spiele bei Platzmangel nicht zu löschen. Ohne Zusage läuft alles normal weiter.
      void navigator.storage?.persist?.().catch(() => false)
      await navigate(`/spiel/${id}`, { replace: true })
    })
  }

  return (
    <Page title={game.name} subtitle={game.rulesLabel} back="/neu">
      <Problems items={error ? [error] : []} />
      <game.Setup onCreate={create} />
    </Page>
  )
}
