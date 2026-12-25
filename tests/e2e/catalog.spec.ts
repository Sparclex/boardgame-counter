import { expect, test } from './fixtures'

test('Spielauswahl: Suche und gemerkte Ansicht', async ({ page }) => {
  await page.goto('/neu')
  const games = page.getByRole('list', { name: 'Neues Spiel' }).getByRole('link')
  const search = page.getByRole('searchbox', { name: 'Spiel suchen' })
  await expect(games).toHaveText(['Tichu', 'Skull King', 'Wizard', 'Anderes Spiel'])
  await expect(page.getByRole('button', { name: 'Galerie' })).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Liste' }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Liste' })).toHaveAttribute('aria-pressed', 'true')

  await search.fill('KING sk')
  await expect(games).toHaveText(['Skull King'])
  await search.fill('jass')
  await expect(games).toHaveCount(0)
  await expect(page.getByText('Kein Spiel gefunden.')).toBeVisible()
  await search.fill('wiz')
  await games.click()
  await expect(page.getByRole('heading', { name: 'Wizard' })).toBeVisible()
})

test('Verlauf: nach Spiel und Spieler filtern; der Filter übersteht den Besuch eines Spiels', async ({ page }) => {
  const session = (id: string, gameId: string, names: string[], status = 'finished') => ({
    id,
    gameId,
    // Ohne bekanntes Regelwerk erscheint das Spiel als Archiv; der Filter muss trotzdem greifen.
    rulesVersion: 'archiv',
    schemaVersion: 1,
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
    status,
    players: names.map((name, i) => ({ id: `p${i}`, name })),
    config: {},
    rounds: [],
  })
  const backup = {
    format: 'board-game-counter-backup',
    formatVersion: 1,
    exportedAt: '2026-12-24T10:00:00.000Z',
    sessions: [
      session('t1', 'tichu', ['René', 'Ben', 'Cleo', 'Dan']),
      session('t2', 'tichu', ['Anna', 'Ben', 'Cleo', 'Dan']),
      session('w1', 'wizard', ['René', 'Eva', 'Finn']),
      session('w2', 'wizard', ['Gina', 'Eva', 'Finn'], 'active'),
    ],
  }
  await page.goto('/einstellungen')
  await page
    .getByLabel('Backup-Datei', { exact: true })
    .setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) })
  await page.getByRole('button', { name: 'Zusammenführen' }).click()
  await expect(page.getByText('Import abgeschlossen.')).toBeVisible()
  await page.getByRole('link', { name: 'Zurück' }).click()

  const history = page.getByRole('region', { name: 'Verlauf' })
  const cards = history.getByRole('listitem')
  const search = history.getByRole('searchbox', { name: 'Spieler suchen' })
  await expect(cards).toHaveCount(3)
  await history.getByRole('button', { name: 'Tichu' }).click()
  await expect(cards).toHaveCount(2)
  await search.fill('rene')
  await expect(cards).toHaveCount(1)
  // Laufende Spiele bleiben immer sichtbar.
  await expect(page.getByRole('region', { name: 'Laufende Spiele' }).getByRole('listitem')).toHaveCount(1)

  await cards.getByRole('link').click()
  await page.getByRole('link', { name: 'Zurück' }).click()
  await expect(search).toHaveValue('rene')
  await expect(cards).toHaveCount(1)

  // Mit dem letzten Tichu von René verschwindet auch der letzte Treffer.
  await search.fill('rene anna')
  await expect(cards).toHaveCount(0)
  await history.getByRole('button', { name: 'Filter zurücksetzen' }).click()
  await expect(cards).toHaveCount(3)
})
