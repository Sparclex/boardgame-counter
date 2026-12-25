import { expect, test } from './fixtures'
import { enterTichu, expectTotals, expectTichuRound, saveRound, startGame } from './steps'

test('Tichu: ganzes Spiel mit Korrektur, Undo und Spielende', async ({ page }) => {
  await startGame(page, 'Tichu', ['Anna', 'Ben', 'Cleo', 'Dan'])

  // Unvollständige Eingabe wird erklärt und nicht gespeichert.
  await expectTichuRound(page, 1)
  await page.getByRole('button', { name: 'Runde speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('Bitte den Sieger der Runde wählen.')

  // 70 : 30, Anna verliert Tichu, Cleo erfüllt grosses Tichu → −30 : 230
  await enterTichu(page, { firstOut: 'Cleo', calls: { Anna: 'Tichu', Cleo: 'Grosses' }, cards: 70 })
  await expect(page.getByTestId('preview-A')).toHaveText('−30')
  await saveRound(page)
  await expectTotals(page, { A: '−30', B: '230' })

  // Doppelsieg A mit grossem Tichu, Dan verliert Tichu → 400 : −100
  await expectTichuRound(page, 2)
  await enterTichu(page, { firstOut: 'Anna', calls: { Anna: 'Grosses', Dan: 'Tichu' } })
  await saveRound(page)
  await expectTotals(page, { A: '370', B: '130' })

  // Korrektur von Runde 1, während Runde 3 schon angefangen ist: 70 : 30 wird 20 : 80 → −80 : 280
  await expectTichuRound(page, 3)
  await page.getByRole('button', { name: 'Ben: Grosses' }).click()
  await page.getByRole('button', { name: 'Runde 1 korrigieren' }).click()
  await expect(page.getByRole('slider')).toHaveValue('70')
  await page.getByRole('slider').fill('20')
  await saveRound(page)
  await expectTotals(page, { A: '320', B: '180' })
  await expect(page.getByRole('button', { name: 'Ben: Grosses' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Rückgängig: Runde 1 korrigiert' }).click()
  await expectTotals(page, { A: '370', B: '130' })

  // Nochmals tippen nimmt die Ansage zurück.
  await page.getByRole('button', { name: 'Ben: Grosses' }).click()
  await expect(page.getByRole('button', { name: 'Ben: Grosses' })).toHaveAttribute('aria-pressed', 'false')

  // Zwei weitere Runden à 400 : 0 beenden das Spiel bei 1170 : 130.
  for (const round of [3, 4]) {
    await expectTichuRound(page, round)
    await enterTichu(page, { firstOut: 'Ben', calls: { Ben: 'Grosses' } })
    await saveRound(page)
  }
  await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText('Sieg: Anna & Ben')
  await expect(page.getByRole('button', { name: 'Runde speichern' })).toHaveCount(0)
  await page.reload()
  await expectTotals(page, { A: '1170', B: '130' })

  await page.getByRole('link', { name: 'Zurück' }).click()
  await expect(page.getByRole('region', { name: 'Verlauf' })).toContainText('Anna & Ben gewinnt')

  // Löschen erst nach Bestätigung.
  await page.getByRole('region', { name: 'Verlauf' }).getByRole('link').click()
  await page.getByRole('button', { name: 'Spiel löschen' }).click()
  await page.getByRole('button', { name: 'Abbrechen' }).click()
  await expectTotals(page, { A: '1170', B: '130' })
  await page.getByRole('button', { name: 'Spiel löschen' }).click()
  await page.getByRole('button', { name: 'Endgültig löschen' }).click()
  await expect(page.getByRole('list', { name: 'Neues Spiel' })).toBeVisible()
})
