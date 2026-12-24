import { expect, test } from './fixtures'
import { enterBids, enterTricks, expectTotals, openRound, saveRound, setStepper, startGame } from './steps'

test('Wizard ohne Sonderkarten: ganzes Spiel mit Korrektur bis zum Gleichstand', async ({ page }) => {
  test.slow()
  const others = { Hugo: 0, Ida: 0, Jan: 0 }
  await startGame(page, 'Wizard', ['Eva', 'Finn', 'Gina', 'Hugo', 'Ida', 'Jan'])
  await openRound(page, 1)
  await enterBids(page, { Eva: 1, Finn: 0, Gina: 1, ...others })
  await expect(page.getByRole('group', { name: 'Sonderkarten' })).toHaveCount(0)
  await enterTricks(page, { Eva: 1, Finn: 0, Gina: 1, ...others })
  await page.getByRole('button', { name: 'Runde speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('2 Stiche eingetragen, gespielt wurden 1.')
  await enterTricks(page, { Gina: 0 })
  await saveRound(page)
  await expectTotals(page, { Eva: '30', Finn: '20', Gina: '−10' })

  await page.getByRole('button', { name: 'Runde 1 korrigieren' }).click()
  await enterTricks(page, { Eva: 0, Gina: 1 })
  await saveRound(page)
  await expectTotals(page, { Eva: '−10', Finn: '20', Gina: '30' })

  // Eva gewinnt immer alles und hat null angesagt: −10 × (2 + … + 10) = −540. Alle anderen erhalten 9 × 20.
  for (let round = 2; round <= 10; round++) {
    await openRound(page, round)
    await enterBids(page, { Eva: 0, Finn: 0, Gina: 0, ...others })
    await enterTricks(page, { Eva: round, Finn: 0, Gina: 0, ...others })
    await saveRound(page)
  }
  await expectTotals(page, { Eva: '−550', Finn: '200', Gina: '210', Hugo: '200' })
  const result = page.getByRole('region', { name: 'Ergebnis' })
  await expect(result).toContainText('Sieg: Gina')
  await expect(page.getByRole('button', { name: /eintragen$/ })).toHaveCount(0)

  // Runde 1 neu: Eva gewinnt den Stich, Gina sagt null an. Alle ausser Eva haben 200.
  await page.getByRole('button', { name: 'Runde 1 korrigieren' }).click()
  await page.getByRole('button', { name: 'Ansagen ändern' }).click()
  await enterBids(page, { Gina: 0 })
  await enterTricks(page, { Eva: 1, Gina: 0 })
  await saveRound(page)
  await expect(result).toContainText('Gleichstand: Finn, Gina, Hugo, Ida, Jan')
})

test('Wizard mit Sonderkarten: Bombe und Wolke', async ({ page }) => {
  await startGame(page, 'Wizard', ['Eva', 'Finn', 'Gina'], 'Mit')
  // Runde 1 geht durch die Bombe an niemanden.
  await openRound(page, 1)
  await enterBids(page, { Eva: 1, Finn: 0, Gina: 0 })
  await enterTricks(page, { Eva: 0, Finn: 0, Gina: 0 })
  await setStepper(page, 'Stiche mit Bombe', 1)
  await saveRound(page)
  await expectTotals(page, { Eva: '−10', Finn: '20', Gina: '20' })

  // Runde 2: Die Wolke hebt Evas Ansage von 1 auf 2 → 40.
  await openRound(page, 2)
  await enterBids(page, { Eva: 1, Finn: 0, Gina: 1 })
  await enterTricks(page, { Eva: 2, Finn: 0, Gina: 0 })
  await expect(page.getByTestId('preview-Eva')).toHaveText('−10')
  await setStepper(page, 'Ansage mit Wolke Eva', 2)
  await expect(page.getByTestId('preview-Eva')).toHaveText('+40')
  await saveRound(page)
  await expectTotals(page, { Eva: '30', Finn: '40', Gina: '10' })

  await page.getByRole('button', { name: 'Runde 2 korrigieren' }).click()
  await expect(page.getByRole('group', { name: 'Ansage mit Wolke Eva' }).getByRole('status')).toHaveText('2')
})
