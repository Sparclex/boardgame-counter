import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Page } from '../components/page'
import { openSession, type OpenedSession } from '../core/open-session'
import { getDraft, getSession } from '../data/sessions'
import { registry } from '../games/registry'
import { Loading } from './loading'
import { NotFound } from './not-found'
import { RoundForm } from './round-form'
import { useSaved } from './use-saved'

export function RoundPage() {
  const { sessionId = '', roundNumber } = useParams()
  const roundIndex = Number(roundNumber) - 1
  const loaded = useSaved(
    async () => ({ session: await getSession(sessionId), draft: await getDraft(sessionId, roundIndex) }),
    [sessionId, roundIndex],
  )

  if (!loaded) return <Loading />
  const { session, draft } = loaded
  if (!session || !Number.isInteger(roundIndex) || roundIndex < 0 || roundIndex > session.rounds.length) {
    return <NotFound />
  }
  const opened = openSession(session, registry)
  if (opened.kind !== 'ok') return <NotFound />
  return <RoundEditor key={roundIndex} opened={opened} roundIndex={roundIndex} draft={draft} />
}

function RoundEditor({ opened, roundIndex, draft }: { opened: OpenedSession; roundIndex: number; draft: unknown }) {
  const { session, group } = opened
  const navigate = useNavigate()
  // Gilt ab dem Öffnen: Trägt ein anderes Tab die Runde inzwischen ein, darf daraus keine Korrektur werden.
  const [isNew] = useState(roundIndex === session.rounds.length)
  const back = `/spiel/${session.id}`

  return (
    <Page
      title={isNew ? `Runde ${roundIndex + 1}` : `Runde ${roundIndex + 1} korrigieren`}
      subtitle={group.title}
      back={back}
    >
      <RoundForm
        opened={opened}
        roundIndex={roundIndex}
        isNew={isNew}
        draft={draft}
        onSaved={() => navigate(back, { replace: true })}
      />
    </Page>
  )
}
