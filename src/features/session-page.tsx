import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate, useParams } from 'react-router'
import { formatPoints } from '../components/format'
import { Page } from '../components/page'
import { ActionBar } from '../components/ui/action-bar'
import { Button } from '../components/ui/button'
import { ConfirmDialog } from '../components/ui/confirm-dialog'
import { Problems } from '../components/ui/problems'
import { openSession, type OpenedSession } from '../core/open-session'
import type { Session } from '../core/session'
import {
  deleteLastRound,
  deleteSession,
  getDraft,
  getLastChange,
  getSession,
  setStatus,
  undoLastChange,
} from '../data/sessions'
import { registry } from '../games/registry'
import { NotFound } from './not-found'
import { RoundForm } from './round-form'
import { formatDate, resultText } from './session-text'
import { useAction } from './use-action'

export function SessionPage() {
  const { sessionId = '' } = useParams()
  const loaded = useLiveQuery(
    async () => {
      const session = await getSession(sessionId)
      return {
        session,
        lastChange: await getLastChange(sessionId),
        draft: session && (await getDraft(sessionId, session.rounds.length)),
      }
    },
    [sessionId],
  )
  if (!loaded) return null
  if (!loaded.session) return <NotFound />
  const opened = openSession(loaded.session, registry)
  if (opened.kind === 'ok') {
    return <PlayableSession opened={opened} lastChange={loaded.lastChange?.label} draft={loaded.draft} />
  }
  return (
    <ArchivedSession session={loaded.session} problems={opened.kind === 'invalid' ? opened.problems : undefined} />
  )
}

interface PlayableSessionProps {
  opened: OpenedSession
  lastChange?: string
  /** Zwischenstand der nächsten Runde. */
  draft: unknown
}

function PlayableSession({ opened, lastChange, draft }: PlayableSessionProps) {
  const { session, game, context, totals, gameStatus, roundsAfterEnd } = opened
  const navigate = useNavigate()
  const { run, error } = useAction()
  const finished = session.status === 'finished'
  const showsEntry = game.inlineEntry && !finished
  const nextIndex = session.rounds.length
  const openRound = (index: number) => void navigate(`/spiel/${session.id}/runde/${index + 1}`)

  async function endGame() {
    // Das Ergebnis steht oben auf der Seite.
    if (await run(() => setStatus(session.id, 'finished'))) window.scrollTo(0, 0)
  }

  const undoButton = lastChange && (
    <Button variant="secondary" onClick={() => void run(() => undoLastChange(session.id))}>
      <span>
        Rückgängig: <span className="font-normal">{lastChange}</span>
      </span>
    </Button>
  )
  const currentRound = showsEntry && (
    <section aria-labelledby="current-round" className="grid grid-cols-1 gap-2">
      <h2 id="current-round" className="text-lg font-bold">
        Runde {nextIndex + 1}
      </h2>
      {/* Der key leert die Maske, sobald eine Runde dazukommt oder wegfällt. */}
      <RoundForm
        key={nextIndex}
        opened={opened}
        roundIndex={nextIndex}
        isNew
        draft={draft}
        onSaved={() => window.scrollTo(0, 0)}
      />
    </section>
  )

  return (
    <Page title={game.name} subtitle={game.rulesLabel} back="/">
      {finished && <Result opened={opened} />}
      {!finished && gameStatus.state === 'active' && gameStatus.notice && (
        <p role="status" className="rounded-2xl border border-control bg-surface p-4 font-medium">
          {gameStatus.notice}
        </p>
      )}
      {roundsAfterEnd > 0 && (
        <p role="status" className="rounded-2xl border border-control bg-surface p-4 font-medium">
          Nach einer Korrektur war das Spiel schon nach Runde {session.rounds.length - roundsAfterEnd} entschieden. Spätere
          Runden zählen weiter mit. Lösche sie, falls sie nicht gelten sollen.
        </p>
      )}

      <game.Scoreboard
        {...context}
        rounds={session.rounds}
        totals={totals}
        currentRound={currentRound}
        onEditRound={openRound}
      />

      <section aria-label="Weitere Aktionen" className="grid gap-2 pb-4">
        {showsEntry && <Problems items={error ? [error] : []} />}
        {showsEntry && undoButton}
        {session.rounds.length > 0 && (
          <ConfirmDialog
            trigger={<Button variant="secondary">Letzte Runde löschen</Button>}
            title={`Runde ${session.rounds.length} löschen?`}
            description="Die Punkte werden neu berechnet. Du kannst das rückgängig machen."
            confirmLabel="Runde löschen"
            onConfirm={() => void run(() => deleteLastRound(session.id))}
          />
        )}
        {!finished && (
          <ConfirmDialog
            trigger={<Button variant="secondary">Spiel beenden</Button>}
            title="Spiel jetzt beenden?"
            description="Der aktuelle Stand gilt als Ergebnis. Du kannst das Spiel später fortsetzen."
            confirmLabel="Beenden"
            onConfirm={() => void endGame()}
          />
        )}
        <DeleteSession session={session} run={run} />
      </section>

      {!showsEntry && (
        <ActionBar>
          <Problems items={error ? [error] : []} />
          {undoButton}
          {!finished && <Button onClick={() => openRound(nextIndex)}>Runde {nextIndex + 1} eintragen</Button>}
          {finished && gameStatus.state === 'active' && (
            <Button onClick={() => void run(() => setStatus(session.id, 'active'))}>Spiel fortsetzen</Button>
          )}
        </ActionBar>
      )}
    </Page>
  )
}

function Result({ opened }: { opened: OpenedSession }) {
  return (
    <section aria-label="Ergebnis" className="rounded-2xl border-2 border-primary bg-surface p-4">
      <h2 className="text-xl font-bold">{resultText(opened)}</h2>
      <ol className="mt-2">
        {opened.standings.map((standing) => (
          <li key={standing.id} className="flex justify-between gap-3 tabular-nums">
            <span className="truncate">
              {standing.rank}. {standing.label}
            </span>
            <span className="font-bold">{formatPoints(standing.points)}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function ArchivedSession({ session, problems }: { session: Session; problems?: string[] }) {
  const { run, error } = useAction()
  return (
    <Page title={session.gameId} subtitle={`Regelwerk ${session.rulesVersion}`} back="/">
      <p className="font-medium">
        {problems
          ? 'Die Daten dieses Spiels sind ungültig. Es bleibt gespeichert und im Export enthalten.'
          : 'Diese App-Version kennt das Regelwerk nicht. Das Spiel bleibt unverändert als Archiv gespeichert und ist im Export enthalten.'}
      </p>
      <Problems items={[...(problems ?? []), ...(error ? [error] : [])]} />
      <p>
        {session.players.map((player) => player.name).join(', ')}
        <span className="block text-muted">
          Runden: {session.rounds.length}, zuletzt geändert {formatDate(session.updatedAt)}
        </span>
      </p>
      <details>
        <summary className="flex min-h-12 cursor-pointer items-center font-semibold">Rohdaten anzeigen</summary>
        <pre tabIndex={0} className="overflow-x-auto rounded-xl bg-surface p-3 text-xs">
          {JSON.stringify({ config: session.config, rounds: session.rounds }, null, 2)}
        </pre>
      </details>
      <DeleteSession session={session} run={run} />
    </Page>
  )
}

function DeleteSession({ session, run }: { session: Session; run: ReturnType<typeof useAction>['run'] }) {
  const navigate = useNavigate()
  async function remove() {
    // Zuerst navigieren würde einen Fehler verbergen.
    if (await run(() => deleteSession(session.id))) await navigate('/', { replace: true })
  }
  return (
    <ConfirmDialog
      trigger={<Button variant="danger">Spiel löschen</Button>}
      title="Spiel löschen?"
      description="Alle Runden dieses Spiels gehen verloren. Das lässt sich nicht rückgängig machen."
      confirmLabel="Endgültig löschen"
      onConfirm={() => void remove()}
    />
  )
}
