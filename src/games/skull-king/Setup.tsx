import { PlayerListForm } from '../../components/player-list-form'
import type { SetupProps } from '../../core/game'
import { MIN_PLAYERS, hasGhost, maxPlayers, type SkullKingConfig } from './rules'

export function Setup({ edition, knownPlayers, onCreate }: SetupProps<SkullKingConfig>) {
  const config: SkullKingConfig = { highestCard: edition === '13' ? 13 : 14 }
  return (
    <PlayerListForm
      min={MIN_PLAYERS}
      max={maxPlayers(config)}
      knownPlayers={knownPlayers}
      note={(playerCount) =>
        hasGhost(config, playerCount) && (
          <p className="text-muted-foreground">Graybeards Geist spielt eine dritte Hand.</p>
        )
      }
      onSubmit={(players) => onCreate(players, config)}
    />
  )
}
