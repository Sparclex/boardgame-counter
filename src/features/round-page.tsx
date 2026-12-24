import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Page } from '../components/page'
import { Problems } from '../components/ui/problems'
import { openSession, type OpenedSession } from '../core/open-session'
import { addRound, getDraft, getSession, saveDraft, updateRound } from '../data/sessions'
import { registry } from '../games/registry'
import { NotFound } from './not-found'
import { describeError, useAction } from './use-action'

export function RoundPage() {
  const { sessionId = '', roundNumber } = useParams()
  const roundIndex = Number(roundNumber) - 1
  const loaded = useLiveQuery(
    async () => ({ session: await getSession(sessionId), draft: await getDraft(sessionId, roundIndex) }),
    [sessionId, roundIndex],
  )

  if (!loaded) return null
  const { session, draft } = loaded
  if (!session || !Number.isInteger(roundIndex) || roundIndex < 0 || roundIndex > session.rounds.length) {
    return <NotFound />
  }
  const opened = openSession(session, registry)
  if (opened.kind !== 'ok') return <NotFound />
  return <RoundForm key={roundIndex} opened={opened} roundIndex={roundIndex} draft={draft} />
}

function RoundForm({ opened, roundIndex, draft }: { opened: OpenedSession; roundIndex: number; draft: unknown }) {
  const { session, game, context } = opened
  const navigate = useNavigate()
  const { run, error } = useAction()
  const [draftError, setDraftError] = useState<string | null>(null)
  // Gilt ab dem Öffnen: Trägt ein anderes Tab die Runde inzwischen ein, darf daraus keine Korrektur werden.
  const [isNew] = useState(roundIndex === session.rounds.length)
  const onDraftChange = useCallback(
    (draft: unknown) => {
      saveDraft(session.id, roundIndex, draft).catch((cause: unknown) => setDraftError(describeError(cause)))
    },
    [session.id, roundIndex],
  )
  const back = `/spiel/${session.id}`

  async function save(round: unknown) {
    await run(async () => {
      await (isNew ? addRound(session.id, roundIndex, round) : updateRound(session.id, roundIndex, round))
      await navigate(back, { replace: true })
    })
  }

  return (
    <Page title={isNew ? `Runde ${roundIndex + 1}` : `Runde ${roundIndex + 1} korrigieren`} subtitle={game.name} back={back}>
      <Problems items={[...new Set([error, draftError])].filter((item) => item !== null)} />
      <game.RoundEntry
        {...context}
        roundIndex={roundIndex}
        round={isNew ? undefined : session.rounds[roundIndex]}
        draft={draft}
        onDraftChange={onDraftChange}
        onSave={(round) => void save(round)}
      />
    </Page>
  )
}
