import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Page } from '../components/page'
import { Problems } from '../components/ui/problems'
import { openSession } from '../core/open-session'
import { addRound, getDraft, getSession, saveDraft, updateRound } from '../data/sessions'
import { registry } from '../games/registry'
import { NotFound } from './not-found'
import { describeError, useAction } from './use-action'

export function RoundPage() {
  const { sessionId = '', roundNumber } = useParams()
  const roundIndex = Number(roundNumber) - 1
  const navigate = useNavigate()
  const { run, error } = useAction()
  const [draftError, setDraftError] = useState<string | null>(null)
  const loaded = useLiveQuery(
    async () => ({ session: await getSession(sessionId), draft: await getDraft(sessionId, roundIndex) }),
    [sessionId, roundIndex],
  )
  const onDraftChange = useCallback(
    (draft: unknown) => {
      saveDraft(sessionId, roundIndex, draft).catch((cause: unknown) => setDraftError(describeError(cause)))
    },
    [sessionId, roundIndex],
  )

  if (!loaded) return null
  const { session, draft } = loaded
  if (!session || !Number.isInteger(roundIndex) || roundIndex < 0 || roundIndex > session.rounds.length) {
    return <NotFound />
  }
  const opened = openSession(session, registry)
  if (opened.kind !== 'ok') return <NotFound />

  const isNew = roundIndex === session.rounds.length
  const { game, context } = opened
  const back = `/spiel/${sessionId}`

  async function save(round: unknown) {
    const saved = await run(() =>
      isNew ? addRound(sessionId, roundIndex, round) : updateRound(sessionId, roundIndex, round),
    )
    if (saved) await navigate(back, { replace: true })
  }

  return (
    <Page title={isNew ? `Runde ${roundIndex + 1}` : `Runde ${roundIndex + 1} korrigieren`} subtitle={game.name} back={back}>
      <Problems items={[error, draftError].filter((item) => item !== null)} />
      <game.RoundEntry
        {...context}
        roundIndex={roundIndex}
        round={opened.session.rounds[roundIndex]}
        draft={draft}
        onDraftChange={onDraftChange}
        onSave={(round) => void save(round)}
      />
    </Page>
  )
}
