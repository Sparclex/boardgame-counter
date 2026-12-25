import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { enterBids, enterTricks, expectTotals, openRound, saveRound, setStepper, startGame } from './steps'

/** Liest den gespeicherten Zwischenstand, weil der Schreibvorgang asynchron ist. */
function savedDraft(page: Page) {
  return page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open('board-game-counter')
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const all = open.result.transaction('drafts').objectStore('drafts').getAll()
          all.onsuccess = () => {
            open.result.close()
            resolve(all.result[0])
          }
        }
      }),
  )
}

test('Skull King: zehn Runden mit Bonus, Neustart, Korrektur und Undo', async ({ page }) => {
  test.slow()
  await startGame(page, 'Skull King', ['Eva', 'Finn', 'Gina'])

  // Runde 1: Eva fängt den Skull King und eine gelbe 14 → 20 + 10 + 40; Finn 0 → 10; Gina verfehlt 1 → −10
  await openRound(page, 1)
  const value = (label: string) => page.getByRole('group', { name: label, exact: true }).getByRole('status')
  for (const name of ['Eva', 'Finn', 'Gina']) await expect(value(`Ansage ${name}`)).toHaveText('0')
  await page.getByRole('button', { name: 'Weiter zu den Stichen' }).click()
  for (const name of ['Eva', 'Finn', 'Gina']) await expect(value(`Stiche ${name}`)).toHaveText('0')
  await page.getByRole('button', { name: 'Ansagen ändern' }).click()
  await enterBids(page, { Eva: 1, Finn: 0, Gina: 1 })

  // Die Ansagen überleben einen Neustart mitten in der Runde.
  await expect.poll(() => savedDraft(page)).toMatchObject({ value: { phase: 'tricks' } })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Gina: Ansage 1 erfüllt' })).toBeVisible()

  // Zu viele Stiche werden abgelehnt.
  await enterTricks(page, { Eva: 1, Finn: 0, Gina: 1 })
  await page.getByRole('button', { name: 'Runde speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('2 Stiche eingetragen, gespielt wurden 1.')

  await enterTricks(page, { Gina: 0 })
  await page.getByText('Bonus Eva').click()
  await setStepper(page, '14 in Gelb, Grün, Violett, Eva', 1)
  await setStepper(page, 'Skull King durch Meerjungfrau, Eva', 1)
  await expect(page.getByTestId('preview-Eva')).toHaveText('+70')
  await saveRound(page)
  await expectTotals(page, { Eva: '70', Finn: '10', Gina: '−10' })

  // Korrektur: Ohne erfüllte Ansage verfällt auch der Bonus.
  await page.getByRole('button', { name: 'Runde 1 korrigieren' }).click()
  await enterTricks(page, { Eva: 0, Gina: 1 })
  await expect(page.getByText('Bonus Eva')).toHaveCount(0)
  await saveRound(page)
  await expectTotals(page, { Eva: '−10', Finn: '10', Gina: '20' })
  await page.getByRole('button', { name: 'Rückgängig: Runde 1 korrigiert' }).click()
  await expectTotals(page, { Eva: '70', Finn: '10', Gina: '−10' })

  // Runden 2 bis 9: Eva sagt alle Stiche an und gewinnt sie: 20 × (2 + … + 9) = 880.
  // Finn und Gina erfüllen ihre Nullansage: je 10 × (2 + … + 9) = 440.
  for (let round = 2; round <= 9; round++) {
    await openRound(page, round)
    await enterBids(page, { Eva: round, Finn: 0, Gina: 0 })
    for (const name of ['Eva', 'Finn', 'Gina']) await page.getByRole('button', { name: `${name}: Ansage` }).click()
    await saveRound(page)
  }
  await expectTotals(page, { Eva: '950', Finn: '450', Gina: '430' })

  // Runde 10: Eva verfehlt null: −100; Finn 5 × 20; Gina 4 × 20
  await openRound(page, 10)
  await enterBids(page, { Eva: 0, Finn: 5, Gina: 4 })
  await enterTricks(page, { Eva: 1, Finn: 5, Gina: 4 })
  await saveRound(page)
  await expectTotals(page, { Eva: '850', Finn: '550', Gina: '510' })
  const result = page.getByRole('region', { name: 'Ergebnis' })
  await expect(result).toContainText('Sieg: Eva')

  // Korrektur im beendeten Spiel, Runde 9 neu: Eva 1 × 20 statt 180, Finn 6 × 20 + 30 statt 90, Gina −90 statt 90
  await page.getByRole('button', { name: 'Runde 9 korrigieren' }).click()
  await page.getByRole('button', { name: 'Ansagen ändern' }).click()
  await enterBids(page, { Eva: 1, Finn: 6, Gina: 0 })
  await enterTricks(page, { Eva: 1, Finn: 6, Gina: 2 })
  await page.getByText('Bonus Finn').click()
  await setStepper(page, 'Pirat durch Skull King, Finn', 1)
  await saveRound(page)
  await expectTotals(page, { Eva: '690', Finn: '610', Gina: '330' })
  await expect(result).toContainText('Sieg: Eva')
})

test('Skull King: Gleichstand nach Runde 10 führt zur Zusatzrunde', async ({ page }) => {
  test.slow()
  await startGame(page, 'Skull King', ['Eva', 'Finn', 'Gina'])
  // Finn und Gina erfüllen immer null, Eva verfehlt immer null: 550 : 550 : −550
  for (let round = 1; round <= 10; round++) {
    await openRound(page, round)
    await enterBids(page, { Eva: 0, Finn: 0, Gina: 0 })
    await enterTricks(page, { Finn: 0, Gina: 0, Eva: round })
    await saveRound(page)
  }
  await expectTotals(page, { Eva: '−550', Finn: '550', Gina: '550' })
  await expect(page.getByText('Gleichstand an der Spitze')).toBeVisible()

  await openRound(page, 11)
  await setStepper(page, 'Karten je Spieler', 2)
  await enterBids(page, { Eva: 0, Finn: 0, Gina: 2 })
  await enterTricks(page, { Eva: 0, Finn: 0, Gina: 2 })
  await saveRound(page)
  await expectTotals(page, { Eva: '−530', Finn: '570', Gina: '590' })
  await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText('Sieg: Gina')
})

test('Skull King fragt einmal nach den Karten; eine neue Wahl gilt nur für künftige Spiele', async ({ page }) => {
  const question = page.getByRole('heading', { name: 'Wie hoch gehen die Karten?' })
  const bonus = (label: string) => page.getByRole('group', { name: `${label}, Eva` })
  const captureSkullKing = async () => {
    await openRound(page, 1)
    await enterBids(page, { Eva: 1, Finn: 0 })
    await enterTricks(page, { Eva: 1, Finn: 0 })
    await page.getByText('Bonus Eva').click()
    await setStepper(page, 'Skull King durch Meerjungfrau, Eva', 1)
  }

  await page.goto('/neu/skull-king')
  await expect(question).toBeVisible()
  await expect(page.getByRole('textbox')).toHaveCount(0)
  await page.getByRole('button', { name: 'Bis 13' }).click()
  for (let count = 3; count < 6; count++) await page.getByRole('button', { name: 'Spieler hinzufügen' }).click()
  await expect(page.getByRole('textbox')).toHaveCount(6)
  await expect(page.getByRole('button', { name: 'Spieler hinzufügen' })).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('textbox')).toHaveCount(3)
  await expect(question).toHaveCount(0)

  await startGame(page, 'Skull King', ['Eva', 'Finn'], 13)
  const first = page.url()
  await captureSkullKing()
  await expect(bonus('Schwarze 14')).toHaveCount(0)
  await saveRound(page)
  await expectTotals(page, { Eva: '70', Finn: '10' })

  await page.goto('/einstellungen')
  await page.getByRole('link', { name: /^Spiele / }).click()
  await expect(page.getByRole('radio', { name: 'Bis 13' })).toBeChecked()
  await page.getByRole('radio', { name: 'Bis 14' }).check()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Bis 14' })).toBeChecked()

  await startGame(page, 'Skull King', ['Eva', 'Finn'], 14)
  await captureSkullKing()
  await expect(bonus('Schwarze 14')).toBeVisible()
  await saveRound(page)
  await expectTotals(page, { Eva: '60', Finn: '10' })

  await page.goto(first)
  await expectTotals(page, { Eva: '70', Finn: '10' })
})

test('Skull King mit Karten bis 13 endet nach Runde 10 mit Gleichstand', async ({ page }) => {
  test.slow()
  await startGame(page, 'Skull King', ['Eva', 'Finn', 'Gina'], 13)
  for (let round = 1; round <= 10; round++) {
    await openRound(page, round)
    await enterBids(page, { Eva: 0, Finn: 0, Gina: 0 })
    await enterTricks(page, { Finn: 0, Gina: 0, Eva: round })
    await saveRound(page)
  }
  await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText('Gleichstand: Finn, Gina')
  await expect(page.getByRole('button', { name: /eintragen$|Spiel fortsetzen/ })).toHaveCount(0)
})
