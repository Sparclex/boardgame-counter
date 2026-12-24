import { formatPoints } from '../components/format'
import type { OpenedSession } from '../core/open-session'

const dateFormat = new Intl.DateTimeFormat('de-CH', { dateStyle: 'medium', timeStyle: 'short' })
export const formatDate = (iso: string) => dateFormat.format(new Date(iso))

/** «Anna 120 · Ben 80», bester zuerst. */
export function standingsText({ standings }: OpenedSession): string {
  return standings.map((standing) => `${standing.label} ${formatPoints(standing.points)}`).join(' · ')
}

/** Überschrift eines beendeten Spiels. */
export function resultText({ gameStatus, standings, session }: OpenedSession): string {
  const leaders = standings.filter((standing) => standing.rank === 1).map((standing) => standing.label)
  if (gameStatus.state === 'finished') return `Sieg: ${leaders.join(', ')}`
  if (session.rounds.length === 0) return 'Ohne Runde beendet'
  return leaders.length > 1 ? `Gleichstand: ${leaders.join(', ')}` : `Vorzeitig beendet, vorne: ${leaders.join(', ')}`
}
