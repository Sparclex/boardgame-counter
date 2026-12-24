import { formatDelta, formatPoints } from '../../components/format'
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
    <div
      role="region"
      aria-label="Punktetafel"
      tabIndex={0}
      className="-mx-4 overflow-x-auto border-y border-line bg-surface"
    >
      <table className="w-full border-separate border-spacing-0 text-center tabular-nums">
        <thead>
          <tr>
            <th scope="col" className="sticky left-0 z-[1] border-r border-b border-line bg-surface px-2 text-sm font-medium text-muted">
              Runde
            </th>
            {players.map((player) => (
              <th key={player.id} scope="col" className="min-w-24 border-b border-line px-2 py-3">
                <span className="mx-auto block max-w-28 truncate font-semibold">{player.name}</span>
                <span className="block text-3xl font-bold" data-testid={`total-${player.name}`}>
                  {formatPoints(totals[player.id] ?? 0)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((round, index) => {
            const running = calculateTotals(rounds.slice(0, index + 1), { config, players })
            const cards = round?.cardsDealt ?? regularCards(index, players.length)
            return (
              <tr key={index}>
                <th scope="row" className="sticky left-0 z-[1] border-r border-b border-line bg-surface p-1 font-normal">
                  {round ? (
                    <button
                      type="button"
                      className="min-h-14 w-16 rounded-lg active:bg-line"
                      onClick={() => onEditRound(index)}
                    >
                      <span className="sr-only">Runde {index + 1} korrigieren: </span>
                      <span aria-hidden className="block text-lg font-bold">
                        {index + 1} ✎
                      </span>
                      <span className="block text-xs text-muted">{cards} Kart.</span>
                    </button>
                  ) : (
                    <span className="block py-1 text-muted">
                      {index + 1}
                      <span className="block text-xs">{cards} Kart.</span>
                    </span>
                  )}
                </th>
                {players.map((player) => {
                  const result = round?.results[player.id]
                  if (!round || !result) return <td key={player.id} className="border-b border-line" />
                  const bonus = bonusPoints(result, config)
                  return (
                    <td key={player.id} className="border-b border-line px-2 py-1">
                      <span className="block text-lg font-bold">{formatPoints(running[player.id] ?? 0)}</span>
                      <span className="block text-sm whitespace-nowrap text-muted">
                        <span title="Stiche / Ansage">
                          {result.tricksWon}/{result.bid}
                        </span>{' '}
                        {formatDelta(scoreResult(result, round.cardsDealt, config))}
                      </span>
                      {bonus > 0 && <span className="block text-xs text-muted">davon Bonus {bonus}</span>}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="sticky left-0 w-fit px-4 py-2 text-sm text-muted">Klein: Stiche/Ansage und Rundenpunkte</p>
    </div>
  )
}
