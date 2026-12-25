import { useNavigate, useParams } from 'react-router'
import { formatPoints } from '../components/format'
import { Page } from '../components/page'
import { ActionBar } from '../components/action-bar'
import { Alert, AlertTitle } from '../components/ui/alert'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardHeader } from '../components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../components/ui/collapsible'
import { ConfirmDialog } from '../components/confirm-dialog'
import { Problems } from '../components/problems'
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
import { Loading } from './loading'
import { NotFound } from './not-found'
import { RoundForm } from './round-form'
import { formatDate, resultText } from './session-text'
import { useAction } from './use-action'
import { useSaved } from './use-saved'

export function SessionPage() {
  const { sessionId = '' } = useParams()
  const loaded = useSaved(async () => {
    const session = await getSession(sessionId)
    return {
      session,
      lastChange: await getLastChange(sessionId),
      draft: session && (await getDraft(sessionId, session.rounds.length)),
    }
  }, [sessionId])
  if (!loaded) return <Loading />
  if (!loaded.session) return <NotFound />
  const opened = openSession(loaded.session, registry)
  if (opened.kind === 'ok') {
    return <PlayableSession opened={opened} lastChange={loaded.lastChange?.label} draft={loaded.draft} />
  }
  return <ArchivedSession session={loaded.session} problems={opened.kind === 'invalid' ? opened.problems : undefined} />
}

interface PlayableSessionProps {
  opened: OpenedSession
  lastChange?: string
  /** Zwischenstand der nächsten Runde. */
  draft: unknown
}

function PlayableSession({ opened, lastChange, draft }: PlayableSessionProps) {
  const { session, game, group, context, totals, gameStatus, roundsAfterEnd } = opened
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
    <Button variant="outline" onClick={() => void run(() => undoLastChange(session.id))}>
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
    <Page title={group.title} back="/">
      {finished && <Result opened={opened} />}
      {!finished && gameStatus.state === 'active' && gameStatus.notice && (
        <Alert role="status">
          <AlertTitle>{gameStatus.notice}</AlertTitle>
        </Alert>
      )}
      {roundsAfterEnd > 0 && (
        <Alert role="status">
          <AlertTitle>
            Das Spiel war schon nach Runde {session.rounds.length - roundsAfterEnd} entschieden. Lösche spätere Runden,
            falls sie nicht zählen sollen.
          </AlertTitle>
        </Alert>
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
            trigger={<Button variant="outline">Letzte Runde löschen</Button>}
            title={`Runde ${session.rounds.length} löschen?`}
            description="Du kannst das rückgängig machen."
            confirmLabel="Runde löschen"
            onConfirm={() => void run(() => deleteLastRound(session.id))}
          />
        )}
        {!finished && (
          <ConfirmDialog
            trigger={<Button variant="outline">Spiel beenden</Button>}
            title="Spiel jetzt beenden?"
            description="Du kannst es später fortsetzen."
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
    <Card role="region" aria-label="Ergebnis" className="shrink-0 gap-2 ring-2 ring-primary">
      <CardHeader>
        <h2 className="text-xl font-bold">{resultText(opened)}</h2>
      </CardHeader>
      <CardContent>
        <ol>
          {opened.standings.map((standing) => (
            <li key={standing.id} className="flex justify-between gap-3 tabular-nums">
              <span className="truncate">
                {standing.rank}. {standing.label}
              </span>
              <span className="font-bold">{formatPoints(standing.points)}</span>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}

function ArchivedSession({ session, problems }: { session: Session; problems?: string[] }) {
  const { run, error } = useAction()
  return (
    <Page title={session.gameId} subtitle={`Regelwerk ${session.rulesVersion}`} back="/">
      <p className="font-medium">
        {problems ? 'Die Daten dieses Spiels sind ungültig.' : 'Diese App-Version kennt das Regelwerk nicht.'}
      </p>
      <Problems items={[...(problems ?? []), ...(error ? [error] : [])]} />
      <p>
        {session.players.map((player) => player.name).join(', ')}
        <span className="block text-muted-foreground">
          Runden: {session.rounds.length}, zuletzt geändert {formatDate(session.updatedAt)}
        </span>
      </p>
      <Collapsible className="grid grid-cols-1 gap-2">
        <CollapsibleTrigger render={<Button variant="outline" />}>Rohdaten anzeigen</CollapsibleTrigger>
        <CollapsibleContent>
          <pre tabIndex={0} className="overflow-x-auto rounded-xl bg-card p-3 text-xs">
            {JSON.stringify({ config: session.config, rounds: session.rounds }, null, 2)}
          </pre>
        </CollapsibleContent>
      </Collapsible>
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
      trigger={<Button variant="destructive">Spiel löschen</Button>}
      title="Spiel löschen?"
      description="Das lässt sich nicht rückgängig machen."
      confirmLabel="Endgültig löschen"
      onConfirm={() => void remove()}
    />
  )
}
