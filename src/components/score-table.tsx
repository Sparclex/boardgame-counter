import { Pencil } from 'lucide-react'
import type { Scores } from '../core/game'
import type { Player } from '../core/session'
import { formatDelta, formatPoints } from './format'
import { Button } from './ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'

export interface ScoreTableCell {
  points: number
  /** Nur in Spielen, in denen jeder seine Stiche ansagt. */
  tricks?: { won: number; bid: number }
  /** In `points` enthalten. */
  bonus?: number
}

export interface ScoreTableRow {
  cards?: number
  /** Ergebnis und Zwischenstand je Spieler-ID; fehlt bei Runden, die noch nicht gespielt sind. */
  played?: { cells: Record<string, ScoreTableCell>; running: Scores }
}

interface ScoreTableProps {
  players: Player[]
  totals: Scores
  rows: ScoreTableRow[]
  /** Erklärung unter der Tafel. */
  note: string
  onEditRound: (roundIndex: number) => void
}

/** Punktetafel für Spiele mit Einzelwertung: eine Zeile je Runde. */
export function ScoreTable({ players, totals, rows, note, onEditRound }: ScoreTableProps) {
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
          {rows.map(({ cards, played }, index) => (
            <TableRow key={index}>
              <TableHead
                scope="row"
                className="sticky left-0 z-[1] border-r border-b border-border bg-card p-1 text-center font-normal"
              >
                {played ? (
                  <Button
                    variant="ghost"
                    className="block min-h-14 w-16 px-0 py-1 font-normal"
                    onClick={() => onEditRound(index)}
                  >
                    <span className="sr-only">Runde {index + 1} korrigieren: </span>
                    <span aria-hidden className="flex items-center justify-center gap-1 text-lg font-bold">
                      {index + 1} <Pencil className="size-4" />
                    </span>
                    {cards !== undefined && <span className="block text-xs text-muted-foreground">{cards} Kart.</span>}
                  </Button>
                ) : (
                  <span className="block py-1 text-muted-foreground">
                    {index + 1}
                    <span className="block text-xs">{cards} Kart.</span>
                  </span>
                )}
              </TableHead>
              {players.map((player) => {
                const cell = played?.cells[player.id]
                if (!played || !cell) return <TableCell key={player.id} className="border-b border-border" />
                return (
                  <TableCell key={player.id} className="border-b border-border px-2 py-1">
                    <span className="block text-lg font-bold">{formatPoints(played.running[player.id] ?? 0)}</span>
                    <span className="block text-sm whitespace-nowrap text-muted-foreground">
                      {cell.tricks && (
                        <span title="Stiche / Ansage">
                          {cell.tricks.won}/{cell.tricks.bid}{' '}
                        </span>
                      )}
                      {formatDelta(cell.points)}
                    </span>
                    {cell.bonus !== undefined && cell.bonus > 0 && (
                      <span className="block text-xs text-muted-foreground">davon Bonus {cell.bonus}</span>
                    )}
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="py-2 text-sm text-muted-foreground">{note}</p>
    </div>
  )
}
