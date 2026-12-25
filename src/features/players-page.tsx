import { Pencil, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../components/confirm-dialog'
import { Page } from '../components/page'
import { NameField } from '../components/player-names'
import { Problems } from '../components/problems'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { nameKey } from '../core/session'
import { addPlayer, deletePlayer, listPlayers, type PlayerEntry } from '../data/players'
import { listSessions, renamePlayer } from '../data/sessions'
import { Loading } from './loading'
import { useAction } from './use-action'
import { useSaved } from './use-saved'

export function PlayersPage() {
  const loaded = useSaved(() => Promise.all([listPlayers(), listSessions()]))
  const [editing, setEditing] = useState<string | null>(null)
  if (!loaded) return <Loading />

  const [entries, sessions] = loaded
  const players = entries.toSorted((a, b) => a.name.localeCompare(b.name, 'de'))
  // Wer aus der Liste entfernt wurde, steht noch in den Spielen.
  const taken = new Map([
    ...sessions.flatMap((session) => session.players.map((player) => [nameKey(player.name), player.name] as const)),
    ...players.map((player) => [player.key, player.name] as const),
  ])
  return (
    <Page title="Spieler" subtitle="Vorschläge beim Spielstart" back="/einstellungen">
      <AddPlayer />
      {players.length === 0 && <p>Noch niemand erfasst. Namen aus neuen Spielen kommen von selbst dazu.</p>}
      <ul aria-label="Spieler" className="grid grid-cols-1 gap-2 pb-4">
        {players.map((player) => (
          <li key={player.key}>
            <Card size="sm">
              <CardContent>
                {editing === player.key ? (
                  <EditPlayer player={player} taken={taken} onClose={() => setEditing(null)} />
                ) : (
                  <PlayerRow player={player} onEdit={() => setEditing(player.key)} />
                )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </Page>
  )
}

function AddPlayer() {
  const [name, setName] = useState('')
  const { run, error } = useAction()
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (name.trim() !== '' && (await run(() => addPlayer(name)))) setName('')
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="grid gap-2">
      <div className="flex items-end gap-2">
        <NameField label="Neuer Spieler" value={name} onChange={setName} />
        <Button type="submit" disabled={name.trim() === ''}>
          Hinzufügen
        </Button>
      </div>
      <Problems items={error ? [error] : []} />
    </form>
  )
}

function PlayerRow({ player, onEdit }: { player: PlayerEntry; onEdit: () => void }) {
  const { run, error } = useAction()
  return (
    <>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold">{player.name}</span>{' '}
          <span className="text-sm text-muted-foreground">
            {player.games} {player.games === 1 ? 'Spiel' : 'Spiele'}
          </span>
        </span>
        <Button variant="outline" size="icon" aria-label={`${player.name} umbenennen`} onClick={onEdit}>
          <Pencil />
        </Button>
        <ConfirmDialog
          trigger={
            <Button variant="destructive" size="icon" aria-label={`${player.name} entfernen`}>
              <Trash2 />
            </Button>
          }
          title={`${player.name} entfernen?`}
          description="Gespeicherte Spiele und die Statistik behalten den Namen."
          confirmLabel="Entfernen"
          onConfirm={() => void run(() => deletePlayer(player.key))}
        />
      </div>
      <Problems items={error ? [error] : []} />
    </>
  )
}

interface EditPlayerProps {
  player: PlayerEntry
  /** Alle Namen nach Schlüssel, auch solche, die nur noch in Spielen stehen. */
  taken: Map<string, string>
  onClose: () => void
}

function EditPlayer({ player, taken, onClose }: EditPlayerProps) {
  const [name, setName] = useState(player.name)
  const { run, error } = useAction()
  const key = nameKey(name)
  const other = key === player.key ? undefined : taken.get(key)
  async function save() {
    if (key !== '' && (await run(() => renamePlayer(player.name, name, other !== undefined)))) onClose()
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    // Zusammenführen verlangt die Bestätigung über den Knopf.
    if (other === undefined) void save()
  }
  return (
    <form onSubmit={submit} className="grid gap-2">
      <NameField label={`Neuer Name für ${player.name}`} value={name} onChange={setName} />
      <Problems items={error ? [error] : []} />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="flex-1" onClick={onClose}>
          Abbrechen
        </Button>
        {other !== undefined ? (
          <ConfirmDialog
            trigger={<Button className="flex-1">Zusammenführen</Button>}
            title={`Mit ${other} zusammenführen?`}
            description={`Diesen Namen gibt es schon. Alle Spiele von ${player.name} zählen danach für ${other}. Das lässt sich nicht rückgängig machen.`}
            confirmLabel="Zusammenführen"
            onConfirm={() => void save()}
          />
        ) : (
          <Button type="submit" className="flex-1" disabled={key === ''}>
            Speichern
          </Button>
        )}
      </div>
    </form>
  )
}
