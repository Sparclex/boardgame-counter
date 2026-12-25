import type { Party } from './game'
import type { GameGroup, OpenedSession } from './open-session'
import { nameKey } from './session'

export interface PlayerStatistic {
  key: string
  name: string
  games: number
  /** Ein geteilter erster Platz zählt für alle an der Spitze. */
  wins: number
  /** Durchschnitt der Endstände; im Team der Endstand des Teams. */
  averagePoints: number
}

export interface GroupStatistic extends GameGroup {
  games: number
  /** Wer in diesem Spiel am meisten gewonnen hat; mehrere bei Gleichstand. */
  champions: { names: string[]; wins: number }
}

export interface Streak {
  name: string
  wins: number
}

export interface PredictionRate {
  label: string
  players: { key: string; name: string; met: number; total: number }[]
}

export interface GameRecord {
  holder: string
  points: number
  sessionId: string
}

export interface Records {
  bestResult?: GameRecord
  bestRound?: GameRecord
  largestWin?: GameRecord
  /** Fehlt, solange es dasselbe Spiel ist wie `largestWin`. */
  closestWin?: GameRecord
  /** Grösster Rückstand, den jemand noch in einen Sieg verwandelt hat. */
  comeback?: GameRecord
}

const byDate = (a: OpenedSession, b: OpenedSession) => (a.session.createdAt < b.session.createdAt ? -1 : 1)

/** Die Personen einer Partei. Über mehrere Spiele hinweg ist jemand am Namen erkennbar. */
function membersOf(party: Party, { context }: OpenedSession): { key: string; name: string }[] {
  return context.players
    .filter((player) => party.playerIds.includes(player.id))
    .map((player) => ({ key: nameKey(player.name), name: player.name }))
}

/** Meiste Siege zuerst, bei gleich vielen die bessere Quote. */
export function rankPlayers(games: OpenedSession[]): PlayerStatistic[] {
  const players = new Map<string, Omit<PlayerStatistic, 'averagePoints'> & { points: number }>()
  // Die Schreibweise des neuesten Spiels gilt.
  for (const opened of games.toSorted(byDate)) {
    for (const standing of opened.standings) {
      for (const { key, name } of membersOf(standing, opened)) {
        const before = players.get(key) ?? { games: 0, wins: 0, points: 0 }
        players.set(key, {
          key,
          name,
          games: before.games + 1,
          wins: before.wins + (standing.rank === 1 ? 1 : 0),
          points: before.points + standing.points,
        })
      }
    }
  }
  return [...players.values()]
    .map(({ points, ...player }) => ({ ...player, averagePoints: points / player.games }))
    .sort((a, b) => b.wins - a.wins || a.games - b.games || a.name.localeCompare(b.name, 'de'))
}

/** Statistik je Spiel, meistgespielte zuerst. */
export function summarizeGroups(games: OpenedSession[]): GroupStatistic[] {
  const groups = new Map<string, OpenedSession[]>()
  for (const opened of games.toSorted(byDate)) {
    groups.set(opened.group.id, [...(groups.get(opened.group.id) ?? []), opened])
  }
  return [...groups.values()]
    .flatMap((list) => {
      const latest = list.at(-1)
      if (!latest) return []
      const players = rankPlayers(list)
      const wins = players[0]?.wins ?? 0
      const names = players.filter((player) => player.wins === wins).map((player) => player.name)
      return [{ ...latest.group, games: list.length, champions: { names, wins } }]
    })
    .sort((a, b) => b.games - a.games || a.title.localeCompare(b.title, 'de'))
}

/** Längste Serie gewonnener Spiele; undefined, solange niemand zweimal hintereinander gewonnen hat. */
export function longestStreak(games: OpenedSession[]): Streak | undefined {
  const current = new Map<string, number>()
  let longest: Streak | undefined
  for (const opened of games.toSorted(byDate)) {
    for (const standing of opened.standings) {
      for (const { key, name } of membersOf(standing, opened)) {
        const wins = standing.rank === 1 ? (current.get(key) ?? 0) + 1 : 0
        current.set(key, wins)
        if (wins > (longest?.wins ?? 1)) longest = { name, wins }
      }
    }
  }
  return longest
}

/** Wie oft jemand seine Vorhersagen erfüllt, je Art der Vorhersage. */
export function ratePredictions(games: OpenedSession[]): PredictionRate[] {
  const rates = new Map<string, Map<string, PredictionRate['players'][number]>>()
  for (const { game, session, context } of games.toSorted(byDate)) {
    const names = new Map(context.players.map((player) => [player.id, player.name]))
    for (const { playerId, label, met } of session.rounds.flatMap((round) => game.getPredictions?.(round) ?? [])) {
      const name = names.get(playerId)
      if (name === undefined) continue
      const key = nameKey(name)
      const players = rates.get(label) ?? new Map<string, PredictionRate['players'][number]>()
      const before = players.get(key) ?? { met: 0, total: 0 }
      players.set(key, { key, name, met: before.met + (met ? 1 : 0), total: before.total + 1 })
      rates.set(label, players)
    }
  }
  return [...rates].map(([label, players]) => ({
    label,
    players: [...players.values()].sort((a, b) => b.met / b.total - a.met / a.total || b.total - a.total),
  }))
}

/** Rekorde eines einzelnen Spiels. Bei gleichem Wert gilt der ältere. */
export function findRecords(games: OpenedSession[]): Records {
  const sorted = games.toSorted(byDate)
  const lowestWins = sorted.at(-1)?.lowestWins ?? false
  const beats = (a: number, b: number) => (lowestWins ? a < b : a > b)
  const records: Records = {}
  const keep = (id: keyof Records, record: GameRecord, isBetter: (a: number, b: number) => boolean) => {
    const best = records[id]
    if (!best || isBetter(record.points, best.points)) records[id] = record
  }

  for (const { session, game, context, standings, lowestWins: direction } of sorted) {
    // Ein selbst benanntes Spiel kann mit beiden Wertungen vorkommen; die neueste gilt.
    if (direction !== lowestWins) continue
    const sessionId = session.id
    const [first, second] = standings
    if (!first) continue
    keep('bestResult', { holder: first.label, points: first.points, sessionId }, beats)
    session.rounds.forEach((round, index) => {
      const scores = game.scoreRound(round, index, context)
      for (const { id, label } of standings) {
        keep('bestRound', { holder: label, points: scores[id] ?? 0, sessionId }, beats)
      }
    })

    const lead = second ? Math.abs(first.points - second.points) : 0
    if (lead === 0) continue
    keep('largestWin', { holder: first.label, points: lead, sessionId }, (a, b) => a > b)
    keep('closestWin', { holder: first.label, points: lead, sessionId }, (a, b) => a < b)
    const deficits = session.rounds.map((_, index) => {
      const totals = game.calculateTotals(session.rounds.slice(0, index + 1), context)
      const all = Object.values(totals)
      return Math.abs((totals[first.id] ?? 0) - (lowestWins ? Math.min(...all) : Math.max(...all)))
    })
    const deficit = Math.max(...deficits)
    if (deficit > 0) keep('comeback', { holder: first.label, points: deficit, sessionId }, (a, b) => a > b)
  }
  if (records.closestWin?.sessionId === records.largestWin?.sessionId) delete records.closestWin
  return records
}
