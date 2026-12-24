import { expect, test } from '@playwright/test'
import { enterTichu, expectTotals, openRound, saveRound, startGame } from './steps'

test('Flugmodus nach dem ersten Laden: Neustart, Spielen und Direktaufruf', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  await page.close()

  const offline = await context.newPage()
  await startGame(offline, 'Tichu', ['Anna', 'Ben', 'Cleo', 'Dan'])
  await openRound(offline, 1)
  await enterTichu(offline, { firstOut: 'Dan', cards: -25 })
  await saveRound(offline)
  await offline.reload()
  await expectTotals(offline, { A: '−25', B: '125' })

  await offline.goto('/neu/skull-king')
  await expect(offline.getByRole('heading', { name: 'Skull King' })).toBeVisible()
  // Nachweis, dass wirklich kein Netz da ist.
  expect(await offline.evaluate(() => fetch('/nicht-im-cache').then(() => 'online', () => 'offline'))).toBe('offline')
})
