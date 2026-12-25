import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Page } from '../components/page'
import { Button } from '../components/ui/button'
import { Problems } from '../components/problems'
import type { Player } from '../core/session'
import { getEdition, setEdition } from '../data/editions'
import { listPlayers } from '../data/players'
import { createSession } from '../data/sessions'
import { registry } from '../games/registry'
import { Loading } from './loading'
import { NotFound } from './not-found'
import { useAction } from './use-action'
import { useSaved } from './use-saved'

export function SetupPage() {
  const { gameId } = useParams()
  const navigate = useNavigate()
  const { run, error } = useAction()
  const game = registry.catalog.find((entry) => entry.id === gameId)
  const [edition, chooseEdition] = useState(() => game && getEdition(game))
  const players = useSaved(listPlayers)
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

  if (game.edition && edition === undefined) {
    return (
      <Page title={game.name} back="/neu">
        <h2 className="text-lg font-semibold">{game.edition.question}</h2>
        <div className="grid gap-3">
          {game.edition.options.map((option) => (
            <Button
              key={option.value}
              variant="outline"
              onClick={() => {
                setEdition(game, option.value)
                chooseEdition(option.value)
              }}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </Page>
    )
  }

  if (!players) return <Loading />
  return (
    <Page title={game.name} back="/neu">
      <Problems items={error ? [error] : []} />
      <game.Setup knownPlayers={players.map((player) => player.name)} edition={edition} onCreate={create} />
    </Page>
  )
}
