import { useCallback, useState } from 'react'
import { Problems } from '../components/ui/problems'
import type { OpenedSession } from '../core/open-session'
import { addRound, saveDraft, updateRound } from '../data/sessions'
import { describeError, useAction } from './use-action'

interface RoundFormProps {
  opened: OpenedSession
  roundIndex: number
  isNew: boolean
  draft: unknown
  onSaved: () => void | Promise<void>
}

/** Eingabemaske des Spiels samt Zwischenstand und Speichern. */
export function RoundForm({ opened, roundIndex, isNew, draft, onSaved }: RoundFormProps) {
  const { session, game, context } = opened
  const { run, error } = useAction()
  const [draftError, setDraftError] = useState<string | null>(null)
  const onDraftChange = useCallback(
    (draft: unknown) => {
      saveDraft(session.id, roundIndex, draft).catch((cause: unknown) => setDraftError(describeError(cause)))
    },
    [session.id, roundIndex],
  )

  async function save(round: unknown) {
    await run(async () => {
      await (isNew ? addRound(session.id, roundIndex, round) : updateRound(session.id, roundIndex, round))
      await onSaved()
    })
  }

  return (
    <>
      <Problems items={[...new Set([error, draftError])].filter((item) => item !== null)} />
      <game.RoundEntry
        {...context}
        roundIndex={roundIndex}
        round={isNew ? undefined : session.rounds[roundIndex]}
        draft={draft}
        onDraftChange={onDraftChange}
        onSave={(round) => void save(round)}
      />
    </>
  )
}
