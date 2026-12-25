import { expect, test } from './fixtures'
import { enterTichu, expectTotals, expectTichuRound, saveRound, startGame } from './steps'

test('Flugmodus nach dem ersten Laden: Neustart, Spielen und Direktaufruf', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  // Der normale Browser-Cache kann eine Lücke im Offline-Cache verdecken, darf aber jederzeit geleert werden.
  const missing = await page.evaluate(async () => {
    const files = performance.getEntriesByType('resource').map((entry) => entry.name)
    const cached = await Promise.all(files.map((file) => caches.match(file, { ignoreSearch: true })))
    return { files: files.length, missing: files.filter((_, i) => !cached[i] && !files[i]?.endsWith('/sw.js')) }
  })
  expect(missing.files).toBeGreaterThan(1)
  expect(missing.missing).toEqual([])
  await context.setOffline(true)
  await page.close()

  const offline = await context.newPage()
  await startGame(offline, 'Tichu', ['Anna', 'Ben', 'Cleo', 'Dan'])
  await expectTichuRound(offline, 1)
  await enterTichu(offline, { firstOut: 'Dan', cards: -25 })
  await saveRound(offline)
  await offline.reload()
  await expectTotals(offline, { A: '−25', B: '125' })

  // Auch die Titelbilder kommen aus dem Offline-Cache.
  await offline.goto('/neu')
  const covers = offline.locator('main img')
  await expect(covers).toHaveCount(4)
  for (const cover of await covers.all()) {
    await expect.poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0)
  }

  await offline.goto('/neu/skull-king')
  await expect(offline.getByRole('heading', { name: 'Skull King' })).toBeVisible()
  // Nachweis, dass wirklich kein Netz da ist.
  expect(
    await offline.evaluate(() =>
      fetch('/nicht-im-cache').then(
        () => 'online',
        () => 'offline',
      ),
    ),
  ).toBe('offline')
})
