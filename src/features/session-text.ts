import type { OpenedSession } from '../core/open-session'

const dateFormat = new Intl.DateTimeFormat('de-CH', { dateStyle: 'medium', timeStyle: 'short' })
export const formatDate = (iso: string) => dateFormat.format(new Date(iso))

/** Ausgang eines beendeten Spiels. */
export function outcome({ gameStatus, standings, session }: OpenedSession): string {
  if (gameStatus.state === 'finished') return 'Sieg'
  if (session.rounds.length === 0) return 'Ohne Runde beendet'
  return standings.filter((standing) => standing.rank === 1).length > 1 ? 'Gleichstand' : 'Vorzeitig beendet'
}

/** Überschrift eines beendeten Spiels. */
export function resultText(opened: OpenedSession): string {
  const label = outcome(opened)
  if (opened.session.rounds.length === 0) return label
  const leaders = opened.standings.filter((standing) => standing.rank === 1).map((standing) => standing.label)
  return `${label}${label === 'Vorzeitig beendet' ? ', vorne' : ''}: ${leaders.join(', ')}`
}
