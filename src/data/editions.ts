import type { RegisteredGame } from '../core/game'

const key = (game: RegisteredGame) => `edition:${game.id}`

/** Gewählte Ausgabe; undefined, solange niemand gewählt hat. */
export function getEdition(game: RegisteredGame): string | undefined {
  const saved = localStorage.getItem(key(game))
  return game.edition?.options.find((option) => option.value === saved)?.value
}

export function setEdition(game: RegisteredGame, value: string): void {
  localStorage.setItem(key(game), value)
}
