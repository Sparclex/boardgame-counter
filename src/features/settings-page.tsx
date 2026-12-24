import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ChangeEvent } from 'react'
import { Page } from '../components/page'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { Choice } from '../components/choice'
import { ConfirmDialog } from '../components/confirm-dialog'
import { Problems } from '../components/problems'
import { BackupError, MAX_BACKUP_BYTES, createBackup, parseBackup, planImport, type Backup } from '../core/backup'
import { openSession } from '../core/open-session'
import type { EditionQuestion, RegisteredGame } from '../core/game'
import type { Session } from '../core/session'
import { getEdition, setEdition } from '../data/editions'
import { importSessions, listSessions, type ImportMode } from '../data/sessions'
import { registry } from '../games/registry'
import { formatDate } from './session-text'
import { useAction } from './use-action'

export function SettingsPage() {
  const sessions = useLiveQuery(listSessions)
  const [backup, setBackup] = useState<Backup | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const { run, error } = useAction()

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    setBackup(null)
    setFileError(null)
    setMessage(null)
    if (!file) return
    try {
      if (file.size > MAX_BACKUP_BYTES)
        throw new BackupError(`Die Datei ist grösser als ${MAX_BACKUP_BYTES / 1024 / 1024} MB.`)
      setBackup(parseBackup(await file.text(), registry))
    } catch (cause) {
      setFileError(cause instanceof BackupError ? cause.message : 'Die Datei konnte nicht gelesen werden.')
    } finally {
      // Dieselbe Datei soll sich erneut wählen lassen.
      input.value = ''
    }
  }

  async function runImport(mode: ImportMode) {
    if (!backup) return
    if (await run(() => importSessions(backup.sessions, mode))) {
      setBackup(null)
      setMessage('Import abgeschlossen.')
    }
  }

  return (
    <Page title="Einstellungen" back="/">
      {registry.catalog.map(
        (game) => game.edition && <EditionSetting key={game.id} game={game} edition={game.edition} />,
      )}

      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Backup exportieren</h2>
        </CardHeader>
        <CardContent className="grid gap-3">
          <p className="text-muted-foreground">Ohne angefangene Runden.</p>
          <Button
            variant="outline"
            disabled={!sessions || sessions.length === 0}
            onClick={() => sessions && downloadBackup(sessions)}
          >
            {sessions?.length ?? 0} {sessions?.length === 1 ? 'Spiel' : 'Spiele'} exportieren
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-lg font-semibold">Backup importieren</h2>
        </CardHeader>
        <CardContent className="grid gap-3">
          <label className="grid gap-2">
            <span className="text-muted-foreground">Backup-Datei wählen</span>
            <Input
              type="file"
              accept="application/json,.json"
              aria-label="Backup-Datei"
              onChange={(event) => void readFile(event)}
            />
          </label>
          <Problems
            items={[fileError && `${fileError} Es wurde nichts geändert.`, error].filter((item) => item !== null)}
          />
          {message && (
            <p role="status" className="font-medium">
              {message}
            </p>
          )}
          {backup && sessions && (
            <ImportPreview backup={backup} existing={sessions} onImport={(mode) => void runImport(mode)} />
          )}
        </CardContent>
      </Card>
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

interface ImportPreviewProps {
  backup: Backup
  existing: Session[]
  onImport: (mode: ImportMode) => void
}

function ImportPreview({ backup, existing, onImport }: ImportPreviewProps) {
  const [conflictMode, setConflictMode] = useState<'copy' | 'skip'>('copy')
  const plan = planImport(existing, backup.sessions)
  const results = backup.sessions.map((session) => openSession(session, registry))
  const archived = results.filter((result) => result.kind === 'unsupported').length
  const byGame = new Map<string, number>()
  for (const result of results) {
    const name = result.kind === 'ok' ? result.game.name : result.session.gameId
    byGame.set(name, (byGame.get(name) ?? 0) + 1)
  }

  return (
    <section aria-label="Importvorschau" className="grid gap-3 border-t border-border pt-3">
      <h3 className="font-semibold">Backup vom {formatDate(backup.exportedAt)}</h3>
      <p>{[...byGame].map(([name, count]) => `${count} × ${name}`).join(', ') || 'Keine Spiele'}</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 tabular-nums">
        <dt>Neu</dt>
        <dd className="font-bold">{plan.added.length}</dd>
        <dt>Schon vorhanden</dt>
        <dd className="font-bold">{plan.identical.length}</dd>
        <dt>Vorhanden mit anderem Inhalt</dt>
        <dd className="font-bold">{plan.conflicting.length}</dd>
        {archived > 0 && (
          <>
            <dt>Davon nur als Archiv lesbar</dt>
            <dd className="font-bold">{archived}</dd>
          </>
        )}
      </dl>
      {plan.conflicting.length > 0 && (
        <Choice
          legend="Abweichende Spiele"
          options={[
            { value: 'copy', label: 'Als Kopie hinzufügen' },
            { value: 'skip', label: 'Nicht importieren' },
          ]}
          value={conflictMode}
          onChange={setConflictMode}
        />
      )}
      <Button onClick={() => onImport(conflictMode)}>Zusammenführen</Button>
      <ConfirmDialog
        trigger={<Button variant="destructive">Alles ersetzen</Button>}
        title="Alle Spiele ersetzen?"
        description={`${existing.length} gespeicherte Spiele werden gelöscht und durch ${backup.sessions.length} aus dem Backup ersetzt. Das lässt sich nicht rückgängig machen.`}
        confirmLabel="Löschen und ersetzen"
        onConfirm={() => onImport('replace')}
      />
    </section>
  )
}

function downloadBackup(sessions: Session[]) {
  const exportedAt = new Date().toISOString()
  const url = URL.createObjectURL(new Blob([createBackup(sessions, exportedAt)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `punktezaehler-${exportedAt.slice(0, 10)}.json`
  link.click()
  // Safari braucht die URL noch kurz nach dem Klick.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
