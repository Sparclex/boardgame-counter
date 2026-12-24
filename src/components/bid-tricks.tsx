import type { ReactNode } from 'react'
import type { Player } from '../core/session'
import { formatDelta } from './format'
import { Stepper } from './stepper'
import { Card, CardContent } from './ui/card'
import { Toggle } from './ui/toggle'

// Eingabe für Spiele, in denen jeder seine Stiche ansagt.

interface BidListProps {
  players: Player[]
  bidOf: (playerId: string) => number | null
  max: number
  onChange: (playerId: string, bid: number) => void
}

export function BidList({ players, bidOf, max, onChange }: BidListProps) {
  return (
    <ul className="grid grid-cols-1 gap-2">
      {players.map((player) => (
        <li key={player.id}>
          <Card size="sm">
            <CardContent className="flex items-center justify-between gap-3">
              <span className="truncate text-lg font-semibold">{player.name}</span>
              <Stepper
                label={`Ansage ${player.name}`}
                value={bidOf(player.id)}
                max={max}
                onChange={(bid) => onChange(player.id, bid)}
              />
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  )
}

interface TricksCardProps {
  name: string
  bid: number
  tricksWon: number | null
  max: number
  /** Rundenpunkte; null, solange die Stiche fehlen. */
  points: number | null
  onChange: (tricksWon: number) => void
  children?: ReactNode
}

export function TricksCard({ name, bid, tricksWon, max, points, onChange, children }: TricksCardProps) {
  return (
    <Card size="sm">
      <CardContent>
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate text-lg font-semibold">{name}</span>
          <span className="text-xl font-bold tabular-nums" data-testid={`preview-${name}`}>
            {points === null ? '–' : formatDelta(points)}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <Toggle
            variant="outline"
            className="min-h-12 min-w-0 shrink px-4 whitespace-normal"
            pressed={tricksWon === bid}
            onPressedChange={() => onChange(bid)}
          >
            <span className="sr-only">{name}: </span>
            Ansage {bid} erfüllt
          </Toggle>
          <Stepper label={`Stiche ${name}`} value={tricksWon} max={max} onChange={onChange} />
        </div>
        {children}
      </CardContent>
    </Card>
  )
}
