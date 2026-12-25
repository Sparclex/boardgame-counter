import packageJson from '../../package.json' with { type: 'json' }
import { expect, test } from './fixtures'
import { expectTotals, openRound, saveRound } from './steps'

test('Anderes Spiel, Spielerverwaltung und Statistik hängen über den Namen zusammen', async ({ page }) => {
  await page.goto('/einstellungen')
  await expect(page.getByText(`Version ${packageJson.version}`)).toBeVisible()
  await page.getByRole('link', { name: /^Spieler/ }).click()
  for (const name of ['Eva', 'Finn', 'Gina']) {
    await page.getByRole('textbox', { name: 'Neuer Spieler' }).fill(name)
    await page.getByRole('button', { name: 'Hinzufügen' }).click()
    await expect(page.getByRole('list', { name: 'Spieler' })).toContainText(name)
  }

  await page.goto('/neu/custom')
  const known = page.getByRole('group', { name: 'Bekannte Spieler' })
  for (const name of ['Eva', 'Gina', 'Finn']) await known.getByRole('button', { name }).click()
  // Nochmals tippen gibt den Platz wieder frei.
  await known.getByRole('button', { name: 'Gina' }).click()
  await expect(page.getByRole('textbox', { name: 'Spieler 2' })).toHaveValue('')
  await page.getByRole('button', { name: 'Spieler 2 entfernen' }).click()
  await page.getByRole('button', { name: 'Spiel starten' }).click()
  await expect(page.getByRole('alert')).toContainText('Bitte den Namen des Spiels eingeben.')
  await page.getByRole('textbox', { name: 'Name des Spiels' }).fill('Skyjo')
  await page.getByRole('radio', { name: 'Wenigste Punkte' }).check()
  await page.getByRole('button', { name: 'Spiel starten' }).click()
  await expect(page.getByRole('heading', { name: 'Skyjo' })).toBeVisible()

  await openRound(page, 1)
  await page.getByRole('button', { name: 'Runde speichern' }).click()
  await expect(page.getByRole('alert')).toContainText('Bitte Punkte eingeben.')
  const eva = page.getByRole('textbox', { name: 'Punkte Eva' })
  await eva.fill('12')
  await eva.press('Enter')
  await expect(page.getByRole('textbox', { name: 'Punkte Finn' })).toBeFocused()
  await page.keyboard.type('4')
  await page.getByRole('button', { name: 'Finn: Minuspunkte' }).click()
  await saveRound(page)
  await expectTotals(page, { Eva: '12', Finn: '−4' })
  // Ein leeres Feld zählt 0.
  await openRound(page, 2)
  await page.getByRole('textbox', { name: 'Punkte Finn' }).fill('7')
  await saveRound(page)
  await expectTotals(page, { Eva: '12', Finn: '3' })
  await page.getByRole('button', { name: 'Spiel beenden' }).click()
  await page.getByRole('button', { name: 'Beenden', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText('Sieg: Finn')

  // Finn heisst neu Fynn, auch im gespielten Spiel und in der Statistik.
  await page.goto('/einstellungen/spieler')
  await page.getByRole('button', { name: 'Finn umbenennen' }).click()
  await page.getByRole('textbox', { name: 'Neuer Name für Finn' }).fill('eva')
  await page.getByRole('button', { name: 'Zusammenführen' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Zusammenführen' }).click()
  await expect(page.getByRole('alert')).toContainText('im selben Spiel')
  await page.getByRole('textbox', { name: 'Neuer Name für Finn' }).fill('Fynn')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await page.getByRole('button', { name: 'Gina entfernen' }).click()
  await page.getByRole('button', { name: 'Entfernen', exact: true }).click()
  await expect(page.getByRole('list', { name: 'Spieler' }).getByRole('listitem')).toHaveCount(2)

  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Verlauf' })).toContainText('Fynn gewinnt')
  await page.getByRole('link', { name: 'Statistik' }).click()
  await expect(page.getByRole('region', { name: 'Siege' }).getByRole('listitem')).toContainText([
    /Fynn.*100 %.*1 von 1 Spiel gewonnen · Ø 3 Punkte/,
    /Eva.*0 %/,
  ])
  await page.getByRole('link', { name: /Höchster Sieg/ }).click()
  await expectTotals(page, { Eva: '12', Fynn: '3' })
})
