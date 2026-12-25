import { useState } from 'react'
import { Choice } from '../../components/choice'
import { PlayerListForm } from '../../components/player-list-form'
import { NameField } from '../../components/player-names'
import type { SetupProps } from '../../core/game'
import { MAX_NAME_LENGTH, MAX_PLAYERS, MIN_PLAYERS, type CustomConfig } from './rules'

export function Setup({ knownPlayers, onCreate }: SetupProps<CustomConfig>) {
  const [name, setName] = useState('')
  const [winner, setWinner] = useState<'highest' | 'lowest'>('highest')
  return (
    <PlayerListForm
      min={MIN_PLAYERS}
      max={MAX_PLAYERS}
      knownPlayers={knownPlayers}
      validate={() => (name.trim() === '' ? ['Bitte den Namen des Spiels eingeben.'] : [])}
      onSubmit={(players) => onCreate(players, { name: name.trim(), lowestWins: winner === 'lowest' })}
    >
      <div>
        <NameField label="Name des Spiels" value={name} maxLength={MAX_NAME_LENGTH} onChange={setName} />
      </div>
      <Choice
        legend="Wer gewinnt?"
        options={[
          { value: 'highest', label: 'Meiste Punkte' },
          { value: 'lowest', label: 'Wenigste Punkte' },
        ]}
        value={winner}
        onChange={setWinner}
      />
    </PlayerListForm>
  )
}
