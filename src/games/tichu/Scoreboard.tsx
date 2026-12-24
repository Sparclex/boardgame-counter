import { formatDelta, formatPoints } from '../../components/format'
import { Pencil } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Card, CardContent } from '../../components/ui/card'
import type { ScoreboardProps } from '../../core/game'
import { calculateTotals, getParties, scoreRound, type TichuConfig, type TichuRound } from './rules'

const CALL_LABELS = { small: 'Tichu', grand: 'Grosses Tichu' }

export function Scoreboard(props: ScoreboardProps<TichuConfig, TichuRound>) {
  const { config, players, rounds, totals, currentRound, onEditRound } = props
  const context = { config, players }
  const [teamA, teamB] = getParties(context)

  function notes(round: TichuRound): string[] {
    const calls = players.flatMap((player) => {
      const call = round.calls[player.id]
      if (!call || call === 'none') return []
      return `${player.name}: ${CALL_LABELS[call]} ${player.id === round.firstOut ? 'erfüllt' : 'verloren'}`
    })
    return round.kind === 'double' ? ['Doppelsieg', ...calls] : calls
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <div className="grid grid-cols-2 gap-3">
        {[teamA, teamB].map((team, index) => (
          <Card
            key={team?.id}
            size="sm"
            role="region"
            aria-label={team?.label}
            className={`min-w-0 text-on-team ${index === 0 ? 'bg-team-a' : 'bg-team-b'}`}
          >
            <CardContent>
              <h2 className="truncate font-semibold">{team?.label}</h2>
              <p className="text-4xl font-bold tracking-tight tabular-nums" data-testid={`total-${team?.id}`}>
                {formatPoints(totals[team?.id ?? ''] ?? 0)}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {currentRound}

      <p className="text-center text-sm text-muted-foreground">Ziel: {config.targetScore} Punkte</p>

      {rounds.length > 0 && (
        <ol reversed aria-label="Gespielte Runden" className="grid grid-cols-1 gap-2">
          {rounds
            .map((round, index) => {
              const scores = scoreRound(round, index, context)
              const running = calculateTotals(rounds.slice(0, index + 1), context)
              return (
                <li key={index}>
                  <Button
                    variant="outline"
                    className="block w-full border-border px-4 text-left font-normal"
                    onClick={() => onEditRound(index)}
                  >
                    <span className="sr-only">Runde {index + 1} korrigieren: </span>
                    <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 tabular-nums">
                      <span>
                        <span className="text-xl font-bold">{formatPoints(running.A ?? 0)}</span>{' '}
                        <span className="text-muted-foreground">{formatDelta(scores.A)}</span>
                      </span>
                      <span aria-hidden className="text-sm text-muted-foreground">
                        Runde {index + 1} <Pencil className="inline size-3.5" />
                      </span>
                      <span className="text-right">
                        <span className="text-muted-foreground">{formatDelta(scores.B)}</span>{' '}
                        <span className="text-xl font-bold">{formatPoints(running.B ?? 0)}</span>
                      </span>
                    </span>
                    {notes(round).length > 0 && (
                      <span className="mt-1 block text-center text-sm text-muted-foreground">
                        {notes(round).join(' · ')}
                      </span>
                    )}
                  </Button>
                </li>
              )
            })
            .reverse()}
        </ol>
      )}
    </div>
  )
}
