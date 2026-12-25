import { ScoreTable, type ScoreTableRow } from '../../components/score-table'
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
  const rows = Array.from({ length: totalRounds(players.length) }, (_, index): ScoreTableRow => {
    const round = rounds[index]
    if (!round) return { cards: cardsIn(index) }
    const cells = Object.entries(round.results).map(([id, result]) => [
      id,
      { tricks: { won: result.tricksWon, bid: finalBid(result) }, points: scoreResult(result) },
    ])
    return {
      cards: cardsIn(index),
      played: {
        cells: Object.fromEntries(cells),
        running: calculateTotals(rounds.slice(0, index + 1), { config, players }),
      },
    }
  })
  return (
    <ScoreTable
      players={players}
      totals={totals}
      rows={rows}
      note="Klein: Stiche/Ansage und Rundenpunkte"
      onEditRound={onEditRound}
    />
  )
}
