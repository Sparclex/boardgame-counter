import { readFile, writeFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { skullKingSession, tichuSession, unknownSession } from '../../src/core/test-sessions'
import { expect, test } from './fixtures'
import {
  enterBids,
  enterTichu,
  enterTricks,
  expectTichuRound,
  expectTotals,
  openRound,
  saveRound,
  startGame,
} from './steps'

async function exportBackup(page: Page): Promise<string> {
  await page.goto('/einstellungen')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /exportieren$/ }).click()
  return readFile(await (await download).path(), 'utf8')
}

async function chooseFile(page: Page, content: string) {
  await page.goto('/einstellungen')
  await page
    .getByLabel('Backup-Datei', { exact: true })
    .setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(content) })
}

const backupOf = (...sessions: unknown[]) =>
  JSON.stringify({
    format: 'board-game-counter-backup',
    formatVersion: 1,
    exportedAt: '2026-12-24T10:00:00.000Z',
    sessions,
  })

const sessionsIn = (text: string) =>
  (JSON.parse(text) as { sessions: { id: string }[] }).sessions.sort((a, b) => a.id.localeCompare(b.id))

test('gemischter Export und Import auf ein leeres Gerät ohne Datenverlust', async ({ page, browser }) => {
  await startGame(page, 'Tichu', ['Anna', 'Ben', 'Cleo', 'Dan'])
  await expectTichuRound(page, 1)
  await enterTichu(page, { firstOut: 'Anna', calls: { Anna: 'Tichu' }, cards: 40 })
  await saveRound(page)
  await startGame(page, 'Skull King', ['Eva', 'Finn'])
  await openRound(page, 1)
  await enterBids(page, { Eva: 1, Finn: 0 })
  await enterTricks(page, { Eva: 1, Finn: 0 })
  await saveRound(page)
  const exported = await exportBackup(page)
  expect(sessionsIn(exported)).toHaveLength(2)

  const otherDevice = await browser.newContext()
  const other = await otherDevice.newPage()
  await chooseFile(other, exported)
  const preview = other.getByRole('region', { name: 'Importvorschau' })
  await expect(preview).toContainText('1 × Skull King, 1 × Tichu')
  await preview.getByRole('button', { name: 'Zusammenführen' }).click()
  await expect(other.getByText('Import abgeschlossen.')).toBeVisible()
  expect(sessionsIn(await exportBackup(other))).toEqual(sessionsIn(exported))

  await other.goto('/')
  await other.getByRole('link', { name: 'Anna & Ben 140 Cleo & Dan 60' }).click()
  await expectTotals(other, { A: '140', B: '60' })
  await otherDevice.close()
})

test('Zusammenführen überschreibt nichts, Ersetzen verlangt eine Bestätigung', async ({ page }) => {
  await chooseFile(page, backupOf(tichuSession(), unknownSession()))
  await expect(page.getByRole('region', { name: 'Importvorschau' })).toContainText('nur als Archiv lesbar')
  await page.getByRole('button', { name: 'Zusammenführen' }).click()
  await expect(page.getByText('Import abgeschlossen.')).toBeVisible()

  await chooseFile(page, backupOf({ ...tichuSession(), rounds: [] }, skullKingSession()))
  await expect(page.getByRole('radio', { name: 'Als Kopie hinzufügen' })).toBeChecked()
  await page.getByRole('button', { name: 'Zusammenführen' }).click()
  await expect(page.getByRole('button', { name: '4 Spiele exportieren' })).toBeVisible()

  // Das unbekannte Spiel ist als Archiv lesbar.
  await page.goto('/spiel/jass-1')
  await expect(page.getByText('Diese App-Version kennt das Regelwerk nicht.')).toBeVisible()

  await chooseFile(page, backupOf(skullKingSession()))
  await page.getByRole('button', { name: 'Alles ersetzen' }).click()
  await page.getByRole('button', { name: 'Abbrechen' }).click()
  await expect(page.getByRole('button', { name: '4 Spiele exportieren' })).toBeVisible()
  await page.getByRole('button', { name: 'Alles ersetzen' }).click()
  await page.getByRole('button', { name: 'Löschen und ersetzen' }).click()
  await expect(page.getByRole('button', { name: '1 Spiel exportieren' })).toBeVisible()
})

test('fehlerhafte und zu grosse Dateien ändern nichts', async ({ page }) => {
  await chooseFile(page, backupOf(tichuSession()))
  await page.getByRole('button', { name: 'Zusammenführen' }).click()
  await expect(page.getByText('Import abgeschlossen.')).toBeVisible()

  const broken = { ...skullKingSession(), rounds: [{ cardsDealt: 1, results: {} }] }
  for (const [content, message] of [
    ['kein json', 'kein gültiges JSON'],
    [backupOf(unknownSession(), broken), 'Spiel 2 enthält ungültige Daten'],
  ] as const) {
    await chooseFile(page, content)
    await expect(page.getByRole('alert')).toContainText(message)
    await expect(page.getByRole('region', { name: 'Importvorschau' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: '1 Spiel exportieren' })).toBeVisible()
  }

  // Playwright überträgt so grosse Inhalte nur als Datei.
  const large = test.info().outputPath('gross.json')
  await writeFile(large, ' '.repeat(50 * 1024 * 1024 + 1))
  await page.goto('/einstellungen')
  await page.getByLabel('Backup-Datei', { exact: true }).setInputFiles(large)
  await expect(page.getByRole('alert')).toContainText('grösser als 50 MB')
  await expect(page.getByRole('button', { name: '1 Spiel exportieren' })).toBeVisible()
})
