import { BidTable, type BidTableRow } from '../../components/bid-table'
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
  const rows = Array.from({ length: Math.max(REGULAR_ROUNDS, rounds.length) }, (_, index): BidTableRow => {
    const round = rounds[index]
    if (!round) return { cards: regularCards(index, players.length) }
    const cells = Object.entries(round.results).map(([id, result]) => [
      id,
      {
        bid: result.bid,
        tricksWon: result.tricksWon,
        points: scoreResult(result, round.cardsDealt, config),
        bonus: bonusPoints(result, config),
      },
    ])
    return {
      cards: round.cardsDealt,
      played: {
        cells: Object.fromEntries(cells),
        running: calculateTotals(rounds.slice(0, index + 1), { config, players }),
      },
    }
  })
  return <BidTable players={players} totals={totals} rows={rows} onEditRound={onEditRound} />
}
