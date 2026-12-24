import { BidTable, type BidTableRow } from '../../components/bid-table'
import type { ScoreboardProps } from '../../core/game'
import {
  calculateTotals,
  cardsIn,
  finalBid,
  scoreResult,
  totalRounds,
  type WizardConfig,
  type WizardRound,
} from './rules'

export function Scoreboard(props: ScoreboardProps<WizardConfig, WizardRound>) {
  const { config, players, rounds, totals, onEditRound } = props
  const rows = Array.from({ length: totalRounds(players.length) }, (_, index): BidTableRow => {
    const round = rounds[index]
    if (!round) return { cards: cardsIn(index) }
    const cells = Object.entries(round.results).map(([id, result]) => [
      id,
      { bid: finalBid(result), tricksWon: result.tricksWon, points: scoreResult(result) },
    ])
    return {
      cards: cardsIn(index),
      played: {
        cells: Object.fromEntries(cells),
        running: calculateTotals(rounds.slice(0, index + 1), { config, players }),
      },
    }
  })
  return <BidTable players={players} totals={totals} rows={rows} onEditRound={onEditRound} />
}
