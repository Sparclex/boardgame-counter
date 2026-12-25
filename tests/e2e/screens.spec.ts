import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import {
  enterBids,
  enterTichu,
  enterTricks,
  expectTichuRound,
  openRound,
  saveRound,
  setCloud,
  startGame,
} from './steps'

/** Prüft einen Bildschirm auf Barrierefreiheit, Touch-Ziele und Breite und legt einen Screenshot ab. */
async function checkScreen(page: Page, name: string) {
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    // Zählt Zeilen als zu klein, die beim Scrollen halb hinter der unteren Leiste liegen. Die Grösse prüfen wir unten.
    .disableRules(['target-size'])
    .analyze()
  expect
    .soft(
      axe.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`),
      name,
    )
    .toEqual([])

  // Reine Beschriftungen über einem Eingabefeld zählen nicht; das Feld selbst ist gross genug.
  const targets =
    'button, a, label:has([role=radio]), input:not([type=radio], [type=range], [aria-hidden=true]), [data-slot=slider]'
  const tooSmall = await page.locator(targets).evaluateAll((elements) =>
    elements
      .filter((element) => element.checkVisibility())
      .map((element) => ({ box: element.getBoundingClientRect(), html: element.outerHTML.slice(0, 120) }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ box, html }) => `${Math.round(box.width)}×${Math.round(box.height)} ${html}`),
  )
  expect.soft(tooSmall, `${name}: Touch-Ziele unter 44 px`).toEqual([])

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect.soft(overflow, `${name}: Seite breiter als der Bildschirm`).toBe(0)
  await page.screenshot({ path: `test-results/screens/${test.info().project.name}-${test.info().title}-${name}.png` })
}

const LONG = 'Maximiliane-Theodora'

for (const { title, colorScheme, viewport } of [
  { title: 'hell-412', colorScheme: 'light', viewport: { width: 412, height: 915 } },
  { title: 'dunkel-320', colorScheme: 'dark', viewport: { width: 320, height: 640 } },
] as const) {
  test.describe(() => {
    test.use({ colorScheme, viewport, reducedMotion: 'reduce' })

    test(title, async ({ page }) => {
      test.slow()
      await page.goto('/')
      await expect(page.getByRole('list', { name: 'Neues Spiel' })).toBeVisible()
      await checkScreen(page, 'start-leer')
      await page.goto('/statistik')
      await expect(page.getByText(/^Hier erscheinen Siege/)).toBeVisible()
      await checkScreen(page, 'statistik-leer')
      await page.goto('/neu')
      await checkScreen(page, 'spielauswahl')
      await page.getByRole('button', { name: 'Liste' }).click()
      await checkScreen(page, 'spielauswahl-liste')
      await page.getByRole('searchbox', { name: 'Spiel suchen' }).fill('jass')
      await expect(page.getByText('Kein Spiel gefunden.')).toBeVisible()
      await checkScreen(page, 'spielauswahl-ohne-treffer')
      await page.goto('/neu/tichu')
      await checkScreen(page, 'tichu-setup')
      await startGame(page, 'Tichu', [LONG, 'Ben', 'Cleo', 'Dan'])
      await expectTichuRound(page, 1)
      await enterTichu(page, { firstOut: 'Ben', calls: { Ben: 'Grosses', Dan: 'Tichu' }, cards: 65 })
      await checkScreen(page, 'tichu-runde')
      await saveRound(page)
      await expectTichuRound(page, 2)
      await enterTichu(page, { firstOut: 'Cleo' })
      await saveRound(page)
      await expectTichuRound(page, 3)
      await checkScreen(page, 'tichu-tafel')

      await page.goto('/neu/skull-king')
      await expect(page.getByRole('heading', { name: 'Wie hoch gehen die Karten?' })).toBeVisible()
      await checkScreen(page, 'skull-king-karten')
      await startGame(page, 'Skull King', [LONG, 'Finn'], 13)
      await openRound(page, 1)
      await enterBids(page, { [LONG]: 1, Finn: 0 })
      await enterTricks(page, { [LONG]: 1, Finn: 0 })
      await page.getByText(`Bonus ${LONG}`).click()
      await checkScreen(page, 'skull-king-stiche-bis-13')
      await page.goto('/einstellungen/spiele')
      await checkScreen(page, 'einstellungen-spiele')
      await page.getByRole('radio', { name: 'Bis 14' }).check()

      const names = [LONG, 'Finn', 'Gina', 'Hugo', 'Ida', 'Jan', 'Kim', 'Leo']
      await startGame(page, 'Skull King', names)
      await openRound(page, 1)
      await checkScreen(page, 'skull-king-ansagen')
      await enterBids(page, Object.fromEntries(names.map((name, index) => [name, index === 0 ? 1 : 0])))
      await enterTricks(page, Object.fromEntries(names.map((name, index) => [name, index === 0 ? 1 : 0])))
      await page.getByText(`Bonus ${LONG}`).click()
      await checkScreen(page, 'skull-king-stiche')
      await saveRound(page)
      await checkScreen(page, 'skull-king-tafel')
      await page.getByRole('button', { name: 'Spiel beenden' }).click()
      await checkScreen(page, 'dialog')
      await page.getByRole('button', { name: 'Beenden', exact: true }).click()
      await expect(page.getByRole('region', { name: 'Ergebnis' })).toBeVisible()
      await checkScreen(page, 'skull-king-ergebnis')

      await page.goto('/neu/wizard')
      await expect(page.getByRole('heading', { name: /^Spielt ihr mit Sonderkarten/ })).toBeVisible()
      await checkScreen(page, 'wizard-sonderkarten')
      await startGame(page, 'Wizard', [LONG, 'Finn', 'Gina'], 'Mit')
      await openRound(page, 1)
      await enterBids(page, { [LONG]: 0, Finn: 0, Gina: 1 })
      await enterTricks(page, { [LONG]: 1, Finn: 0, Gina: 0 })
      await setCloud(page, LONG, 1)
      await checkScreen(page, 'wizard-stiche')
      await saveRound(page)
      await checkScreen(page, 'wizard-tafel')

      await page.goto('/neu/custom')
      const known = page.getByRole('group', { name: 'Bekannte Spieler' })
      for (const name of [LONG, 'Finn', 'Gina']) await known.getByRole('button', { name }).click()
      await page.getByRole('textbox', { name: 'Name des Spiels' }).fill('Die Siedler von Catan')
      await checkScreen(page, 'anderes-setup')
      await page.getByRole('button', { name: 'Spiel starten' }).click()
      await openRound(page, 1)
      await page.getByRole('textbox', { name: `Punkte ${LONG}` }).fill('-99999')
      await page.getByRole('textbox', { name: 'Punkte Finn' }).fill('8')
      await checkScreen(page, 'anderes-runde')
      await saveRound(page)
      await checkScreen(page, 'anderes-tafel')
      await page.getByRole('button', { name: 'Spiel beenden' }).click()
      await page.getByRole('button', { name: 'Beenden', exact: true }).click()
      await expect(page.getByRole('region', { name: 'Ergebnis' })).toBeVisible()

      await page.goto('/')
      await expect(page.getByRole('region', { name: 'Verlauf' })).toBeVisible()
      await checkScreen(page, 'start')
      await page.goto('/einstellungen/spieler')
      await page.getByRole('button', { name: 'Finn umbenennen' }).click()
      await page.getByRole('textbox', { name: 'Neuer Name für Finn' }).fill('Ben')
      await checkScreen(page, 'einstellungen-spieler')
      await page.goto('/einstellungen')
      await checkScreen(page, 'einstellungen')
      await page.getByLabel('Backup-Datei', { exact: true }).setInputFiles('tests/fixtures/demo-backup.json')
      await expect(page.getByRole('region', { name: 'Importvorschau' })).toBeVisible()
      await checkScreen(page, 'importvorschau')
      await page.getByRole('button', { name: 'Alles ersetzen' }).click()
      await page.getByRole('button', { name: 'Löschen und ersetzen' }).click()
      await expect(page.getByText('Import abgeschlossen.')).toBeVisible()
      await page.goto('/')
      await expect(page.getByRole('region', { name: 'Verlauf' }).getByRole('listitem')).toHaveCount(3)
      await checkScreen(page, 'start-voll')
      await page.goto('/statistik')
      await expect(page.getByRole('region', { name: 'Siege' })).toBeVisible()
      await checkScreen(page, 'statistik')
      await page.getByRole('button', { name: 'Tichu', exact: true }).click()
      await expect(page.getByRole('region', { name: 'Rekorde' })).toBeVisible()
      await checkScreen(page, 'statistik-tichu')
      await page.goto('/')
      await page.getByRole('searchbox', { name: 'Spieler suchen' }).fill('niemand')
      await page
        .getByRole('button', { name: 'Filter zurücksetzen' })
        .evaluate((button) => button.scrollIntoView({ block: 'center' }))
      await checkScreen(page, 'verlauf-ohne-treffer')
      await page.goto('/spiel/sk-gleichstand')
      await expect(page.getByText('Gleichstand an der Spitze')).toBeVisible()
      await checkScreen(page, 'skull-king-gleichstand')
      await page.goto('/spiel/jass-archiv')
      await expect(page.getByText('Diese App-Version kennt das Regelwerk nicht.')).toBeVisible()
      await checkScreen(page, 'archiv')
    })
  })
}
