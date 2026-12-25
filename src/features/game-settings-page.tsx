import { useState } from 'react'
import { Choice } from '../components/choice'
import { Page } from '../components/page'
import { Card, CardContent, CardHeader } from '../components/ui/card'
import type { EditionQuestion, RegisteredGame } from '../core/game'
import { getEdition, setEdition } from '../data/editions'
import { registry } from '../games/registry'

export function GameSettingsPage() {
  return (
    <Page title="Spiele" subtitle="Gilt für neue Spiele" back="/einstellungen">
      {registry.catalog.map(
        (game) => game.edition && <EditionSetting key={game.id} game={game} edition={game.edition} />,
      )}
    </Page>
  )
}

function EditionSetting({ game, edition }: { game: RegisteredGame; edition: EditionQuestion }) {
  const [value, setValue] = useState(() => getEdition(game) ?? null)
  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-semibold">{game.name}</h2>
      </CardHeader>
      <CardContent className="grid gap-3">
        <Choice
          legend={edition.question}
          options={edition.options}
          value={value}
          onChange={(next) => {
            setEdition(game, next)
            setValue(next)
          }}
        />
      </CardContent>
    </Card>
  )
}
