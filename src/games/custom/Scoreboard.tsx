import { ScoreTable, type ScoreTableRow } from '../../components/score-table'
import type { ScoreboardProps } from '../../core/game'
import { calculateTotals, scoreRound, type CustomConfig, type CustomRound } from './rules'

export function Scoreboard(props: ScoreboardProps<CustomConfig, CustomRound>) {
  const { config, players, rounds, totals, onEditRound } = props
  const rows = rounds.map((round, index): ScoreTableRow => ({
    played: {
      cells: Object.fromEntries(Object.entries(scoreRound(round)).map(([id, points]) => [id, { points }])),
      running: calculateTotals(rounds.slice(0, index + 1), { config, players }),
    },
  }))
  return (
    <ScoreTable
      players={players}
      totals={totals}
      rows={rows}
      note={config.lowestWins ? 'Wenigste Punkte gewinnen.' : 'Meiste Punkte gewinnen.'}
      onEditRound={onEditRound}
    />
  )
}
