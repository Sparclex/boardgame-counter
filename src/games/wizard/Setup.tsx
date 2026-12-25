import { PlayerListForm } from '../../components/player-list-form'
import type { SetupProps } from '../../core/game'
import { MAX_PLAYERS, MIN_PLAYERS, totalRounds, type WizardConfig } from './rules'

export function Setup({ edition, knownPlayers, onCreate }: SetupProps<WizardConfig>) {
  const specialCards = edition === 'with'
  return (
    <PlayerListForm
      min={MIN_PLAYERS}
      max={MAX_PLAYERS}
      knownPlayers={knownPlayers}
      note={(playerCount) => (
        <p className="text-muted-foreground">
          {totalRounds(playerCount)} Runden, {specialCards ? 'mit' : 'ohne'} Sonderkarten.
        </p>
      )}
      onSubmit={(players) => onCreate(players, { specialCards })}
    />
  )
}
