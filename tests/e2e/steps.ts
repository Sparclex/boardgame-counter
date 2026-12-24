import { expect, type Page } from '@playwright/test'

/** Die Frage nach der Ausgabe kommt je Spiel nur beim ersten Mal; danach gilt die gemerkte Antwort. */
export async function startGame(
  page: Page,
  game: 'Tichu' | 'Skull King' | 'Wizard',
  names: string[],
  edition: 13 | 14 | 'Ohne' | 'Mit' = game === 'Wizard' ? 'Ohne' : 14,
) {
  await page.goto('/')
  // Ohne gespeicherte Spiele steht die Auswahl schon auf der Startseite.
  const games = page.getByRole('list', { name: 'Neues Spiel' })
  const newGame = page.getByRole('link', { name: 'Neues Spiel' })
  await expect(games.or(newGame)).toBeVisible()
  if (await newGame.isVisible()) await newGame.click()
  await games.getByRole('link', { name: game }).click()
  const fields = page.getByRole('textbox', { name: /^Spieler / })
  const answer = page.getByRole('button', {
    name: typeof edition === 'number' ? `Bis ${edition}` : edition,
    exact: true,
  })
  await expect(fields.first().or(answer)).toBeVisible()
  if (await answer.isVisible()) await answer.click()
  await expect(fields.first()).toBeVisible()
  while ((await fields.count()) < names.length) await page.getByRole('button', { name: 'Spieler hinzufügen' }).click()
  while ((await fields.count()) > names.length)
    await page
      .getByRole('button', { name: /entfernen$/ })
      .last()
      .click()
  for (const [index, name] of names.entries()) await fields.nth(index).fill(name)
  await page.getByRole('button', { name: 'Spiel starten' }).click()
  if (game === 'Tichu') await expectTichuRound(page, 1)
  else await expect(page.getByRole('button', { name: 'Runde 1 eintragen' })).toBeVisible()
}

export async function openRound(page: Page, round: number) {
  await page.getByRole('button', { name: `Runde ${round} eintragen` }).click()
  await expect(page.getByRole('heading', { name: `Runde ${round}`, exact: true })).toBeVisible()
}

/** Tichu zeigt die Maske der laufenden Runde immer auf der Punktetafel. */
export async function expectTichuRound(page: Page, round: number) {
  await expect(page.getByRole('heading', { name: `Runde ${round}`, exact: true })).toBeVisible()
}

interface TichuRound {
  firstOut: string
  calls?: Record<string, 'Keine' | 'Tichu' | 'Grosses'>
  /** Kartenpunkte von Team A; ohne Angabe Doppelsieg. */
  cards?: number
}

/** Füllt eine leere Maske aus. */
export async function enterTichu(page: Page, { firstOut, calls = {}, cards }: TichuRound) {
  for (const [player, call] of Object.entries(calls)) {
    if (call === 'Keine') continue
    await page.getByRole('button', { name: `${player}: ${call}`, exact: true }).click()
  }
  await page.getByRole('button', { name: `${firstOut}: Zuerst`, exact: true }).click()
  if (cards === undefined) await page.getByRole('radio', { name: 'Doppelsieg' }).check()
  else await page.getByRole('slider').fill(String(cards))
}

/** Stellt einen Zähler über seine Tasten ein, wie am Tisch. */
export async function setStepper(page: Page, label: string, target: number) {
  const group = page.getByRole('group', { name: label, exact: true })
  const value = group.getByRole('status')
  if ((await value.textContent()) === '–') await group.getByRole('button', { name: /weniger$/ }).click()
  for (let current = Number(await value.textContent()); current !== target;) {
    const step = current < target ? 1 : -1
    await group.getByRole('button', { name: step > 0 ? /mehr$/ : /weniger$/ }).click()
    current += step
    await expect(value).toHaveText(String(current))
  }
}

export async function enterBids(page: Page, bids: Record<string, number>) {
  for (const [player, bid] of Object.entries(bids)) await setStepper(page, `Ansage ${player}`, bid)
  await page.getByRole('button', { name: 'Weiter zu den Stichen' }).click()
  await expect(page.getByRole('heading', { name: 'Gewonnene Stiche' })).toBeVisible()
}

export async function enterTricks(page: Page, tricks: Record<string, number>) {
  for (const [player, count] of Object.entries(tricks)) await setStepper(page, `Stiche ${player}`, count)
}

/** Mit `change` 0 bleibt die Wolke weg. */
export async function setCloud(page: Page, name: string, change: number) {
  if (change === 0) return
  await page.getByRole('button', { name: `${name}: Wolke`, exact: true }).click()
  await page
    .getByRole('group', { name: `Ansage ${name} mit Wolke` })
    .getByRole('button', { name: change > 0 ? '+1' : '−1' })
    .click()
}

export async function saveRound(page: Page) {
  await page.getByRole('button', { name: 'Runde speichern' }).click()
  await expect(page.getByRole('button', { name: /^Rückgängig/ })).toBeVisible()
}

export async function expectTotals(page: Page, totals: Record<string, string>) {
  for (const [party, points] of Object.entries(totals)) {
    await expect(page.getByTestId(`total-${party}`)).toHaveText(points)
  }
}
