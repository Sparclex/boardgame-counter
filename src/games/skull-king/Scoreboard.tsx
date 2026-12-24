import { formatDelta, formatPoints } from '../../components/format'
import { Pencil } from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table'
import type { ScoreboardProps } from '../../core/game'
import {
  REGULAR_ROUNDS,
  bonusPoints,
  calculateTotals,
  regularCards,
  scoreResult,
  type SkullKingConfig,
  type SkullKingRound,
} from './rules'

export function Scoreboard(props: ScoreboardProps<SkullKingConfig, SkullKingRound>) {
  const { config, players, rounds, totals, onEditRound } = props
  const rows = Array.from({ length: Math.max(REGULAR_ROUNDS, rounds.length) }, (_, index) => rounds[index])

  return (
    <div>
      <Table
        className="border-separate border-spacing-0 text-center text-base tabular-nums"
        containerProps={{
          role: 'region',
          'aria-label': 'Punktetafel',
          tabIndex: 0,
          className: '-mx-4 w-auto border-y border-border bg-card',
        }}
      >
        <TableHeader>
          <TableRow>
            <TableHead
              scope="col"
              className="sticky left-0 z-[1] border-r border-b border-border bg-card px-2 text-center text-sm font-medium text-muted-foreground"
            >
              Runde
            </TableHead>
            {players.map((player) => (
              <TableHead
                key={player.id}
                scope="col"
                className="h-auto min-w-24 border-b border-border px-2 py-3 text-center"
              >
                <span className="mx-auto block max-w-28 truncate font-semibold">{player.name}</span>
                <span className="block text-3xl font-bold" data-testid={`total-${player.name}`}>
                  {formatPoints(totals[player.id] ?? 0)}
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((round, index) => {
            const running = calculateTotals(rounds.slice(0, index + 1), { config, players })
            const cards = round?.cardsDealt ?? regularCards(index, players.length)
            return (
              <TableRow key={index}>
                <TableHead
                  scope="row"
                  className="sticky left-0 z-[1] border-r border-b border-border bg-card p-1 text-center font-normal"
                >
                  {round ? (
                    <Button
                      variant="ghost"
                      className="block min-h-14 w-16 px-0 py-1 font-normal"
                      onClick={() => onEditRound(index)}
                    >
                      <span className="sr-only">Runde {index + 1} korrigieren: </span>
                      <span aria-hidden className="flex items-center justify-center gap-1 text-lg font-bold">
                        {index + 1} <Pencil className="size-4" />
                      </span>
                      <span className="block text-xs text-muted-foreground">{cards} Kart.</span>
                    </Button>
                  ) : (
                    <span className="block py-1 text-muted-foreground">
                      {index + 1}
                      <span className="block text-xs">{cards} Kart.</span>
                    </span>
                  )}
                </TableHead>
                {players.map((player) => {
                  const result = round?.results[player.id]
                  if (!round || !result) return <TableCell key={player.id} className="border-b border-border" />
                  const bonus = bonusPoints(result, config)
                  return (
                    <TableCell key={player.id} className="border-b border-border px-2 py-1">
                      <span className="block text-lg font-bold">{formatPoints(running[player.id] ?? 0)}</span>
                      <span className="block text-sm whitespace-nowrap text-muted-foreground">
                        <span title="Stiche / Ansage">
                          {result.tricksWon}/{result.bid}
                        </span>{' '}
                        {formatDelta(scoreResult(result, round.cardsDealt, config))}
                      </span>
                      {bonus > 0 && <span className="block text-xs text-muted-foreground">davon Bonus {bonus}</span>}
                    </TableCell>
                  )
                })}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <p className="py-2 text-sm text-muted-foreground">Klein: Stiche/Ansage und Rundenpunkte</p>
    </div>
  )
}
