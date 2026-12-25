import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { formatPoints } from '../components/format'
import { Page } from '../components/page'
import { Card, CardContent, CardHeader } from '../components/ui/card'
import { openSession, type OpenedSession } from '../core/open-session'
import {
  findRecords,
  longestStreak,
  rankPlayers,
  ratePredictions,
  summarizeGroups,
  type GameRecord,
  type GroupStatistic,
} from '../core/statistics'
import { listSessions } from '../data/sessions'
import { registry } from '../games/registry'
import { GameFilter } from './game-filter'
import { Loading } from './loading'
import { outcome } from './session-text'
import { useSaved } from './use-saved'
import { useStoredState } from './use-stored-state'

/** Zählt nur Spiele mit Resultat. */
const isDecided = (opened: OpenedSession) => ['Sieg', 'Gleichstand'].includes(outcome(opened))
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

export function StatisticsPage() {
  const sessions = useSaved(listSessions)
  const [storedGame, setGame] = useStoredState(sessionStorage, 'statistics-game')
  if (!sessions) return <Loading />

  const decided = sessions.flatMap((session) => {
    if (session.status !== 'finished') return []
    const opened = openSession(session, registry)
    return opened.kind === 'ok' && isDecided(opened) ? [opened] : []
  })
  const groups = summarizeGroups(decided)
  if (groups.length === 0) {
    return (
      <Page title="Statistik" back="/">
        <p>Hier erscheinen Siege, Rekorde und Serien, sobald ein Spiel zu Ende gespielt ist.</p>
      </Page>
    )
  }
  const only = groups.length === 1 ? groups[0]?.id : undefined
  const selected = only ?? (groups.some((group) => group.id === storedGame) ? storedGame : '')
  const games = selected === '' ? decided : decided.filter((opened) => opened.group.id === selected)

  return (
    <Page title="Statistik" subtitle={only === undefined ? undefined : groups[0]?.title} back="/">
      {groups.length > 1 && <GameFilter groups={groups} value={selected} onChange={setGame} />}
      <Overview games={games} />
      <Ranking games={games} showAverage={selected !== ''} />
      {selected === '' ? (
        <Groups groups={groups} onSelect={setGame} />
      ) : (
        <>
          <RecordList games={games} />
          <Predictions games={games} />
        </>
      )}
      <p className="pb-4 text-sm text-muted-foreground">
        Ein geteilter erster Platz zählt als Sieg. Vorzeitig beendete Spiele zählen nicht.
      </p>
    </Page>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card role="region" aria-label={title} className="shrink-0">
      <CardHeader>
        <h2 className="text-lg font-semibold">{title}</h2>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

function Overview({ games }: { games: OpenedSession[] }) {
  const streak = longestStreak(games)
  const rounds = games.reduce((sum, { session }) => sum + session.rounds.length, 0)
  return (
    <Section title="Überblick">
      <dl className="grid grid-cols-2 gap-3">
        {[
          { label: games.length === 1 ? 'Spiel' : 'Spiele', value: games.length },
          { label: rounds === 1 ? 'Runde' : 'Runden', value: rounds },
        ].map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-3xl font-bold tabular-nums">{value}</dd>
          </div>
        ))}
        {streak && (
          <div className="col-span-2 flex flex-col-reverse">
            <dt className="text-sm text-muted-foreground">Längste Siegesserie: {streak.wins} Spiele in Folge</dt>
            <dd className="truncate text-xl font-bold">{streak.name}</dd>
          </div>
        )}
      </dl>
    </Section>
  )
}

/** Name, Text und Balken für einen Anteil. */
function ShareRow({ name, detail, share }: { name: string; detail: string; share: number }) {
  const percent = `${Math.round(share * 100)} %`
  return (
    <li className="grid gap-1 py-2">
      <span className="flex items-baseline justify-between gap-3">
        <span className="truncate font-semibold">{name}</span>{' '}
        <span className="shrink-0 font-bold tabular-nums">{percent}</span>
      </span>{' '}
      <span aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
        <span className="block h-full rounded-full bg-primary" style={{ width: percent.replace(' ', '') }} />
      </span>
      <span className="text-sm text-muted-foreground tabular-nums">{detail}</span>
    </li>
  )
}

function Ranking({ games, showAverage }: { games: OpenedSession[]; showAverage: boolean }) {
  return (
    <Section title="Siege">
      <ol className="-my-2 divide-y divide-border">
        {rankPlayers(games).map((player) => (
          <ShareRow
            key={player.key}
            name={player.name}
            detail={
              `${player.wins} von ${plural(player.games, 'Spiel', 'Spielen')} gewonnen` +
              // Punkte verschiedener Spiele lassen sich nicht vergleichen.
              (showAverage ? ` · Ø ${formatPoints(Math.round(player.averagePoints))} Punkte` : '')
            }
            share={player.wins / player.games}
          />
        ))}
      </ol>
    </Section>
  )
}

function Groups({ groups, onSelect }: { groups: GroupStatistic[]; onSelect: (id: string) => void }) {
  return (
    <Section title="Spiele">
      <ul className="-my-2 divide-y divide-border">
        {groups.map(({ id, title, games, champions }) => (
          <li key={id}>
            <button
              type="button"
              className="flex min-h-14 w-full items-center gap-3 py-2 text-left active:bg-muted"
              onClick={() => {
                onSelect(id)
                window.scrollTo(0, 0)
              }}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{title}</span>{' '}
                <span className="block text-sm text-muted-foreground [overflow-wrap:anywhere]">
                  {plural(games, 'Spiel', 'Spiele')} · Meiste Siege: {champions.names.join(', ')} ({champions.wins})
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0" />
            </button>
          </li>
        ))}
      </ul>
    </Section>
  )
}

function RecordList({ games }: { games: OpenedSession[] }) {
  const { bestResult, bestRound, largestWin, closestWin, comeback } = findRecords(games)
  const rows: [string, GameRecord | undefined, string][] = [
    ['Bestes Ergebnis', bestResult, 'Punkte'],
    ['Beste Runde', bestRound, 'Punkte'],
    ['Höchster Sieg', largestWin, 'Punkte Vorsprung'],
    ['Knappster Sieg', closestWin, 'Punkte Vorsprung'],
    ['Grösste Aufholjagd', comeback, 'Punkte Rückstand gedreht'],
  ]
  return (
    <Section title="Rekorde">
      <ul className="-my-2 divide-y divide-border">
        {rows.map(
          ([label, record, unit]) =>
            record && (
              <li key={label}>
                <Link
                  to={`/spiel/${record.sessionId}`}
                  className="flex min-h-14 items-center gap-3 py-2 active:bg-muted"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-muted-foreground">{label}</span>{' '}
                    <span className="block truncate font-semibold">{record.holder}</span>{' '}
                    <span className="block text-sm tabular-nums">
                      <span className="font-bold">{formatPoints(record.points)}</span> {unit}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0" />
                </Link>
              </li>
            ),
        )}
      </ul>
    </Section>
  )
}

function Predictions({ games }: { games: OpenedSession[] }) {
  return ratePredictions(games).map(({ label, players }) => (
    <Section key={label} title={`Trefferquote: ${label}`}>
      <ol className="-my-2 divide-y divide-border">
        {players.map(({ key, name, met, total }) => (
          <ShareRow key={key} name={name} detail={`${met} von ${total} erfüllt`} share={met / total} />
        ))}
      </ol>
    </Section>
  ))
}
