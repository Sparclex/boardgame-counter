export const MINUS = '−'

export function formatPoints(points: number): string {
  return points < 0 ? `${MINUS}${-points}` : String(points)
}

/** Mit Vorzeichen, für Rundenpunkte. */
export function formatDelta(points: number): string {
  return points > 0 ? `+${points}` : formatPoints(points)
}
