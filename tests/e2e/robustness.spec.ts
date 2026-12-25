import { execFileSync } from 'node:child_process'
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { startServer } from '../../scripts/serve.mjs'
import { skullKingSession } from '../../src/core/test-sessions'
import { expect, test } from './fixtures'
import {
  enterBids,
  enterTichu,
  enterTricks,
  expectTichuRound,
  expectTotals,
  openRound,
  saveRound,
  setStepper,
  startGame,
} from './steps'

const TEAMS = ['Anna', 'Ben', 'Cleo', 'Dan']

/** Zwei Klicks, bevor die App den ersten verarbeitet hat. */
const doubleTap = (element: Element) => {
  ;(element as HTMLElement).click()
  ;(element as HTMLElement).click()
}

test('Doppeltipp startet ein Spiel, speichert eine Runde und nimmt einen Schritt zurück', async ({ page }) => {
  await page.goto('/neu/tichu')
  for (const [i, name] of TEAMS.entries()) await page.getByRole('textbox', { name: `Spieler ${i + 1}` }).fill(name)
  await page.getByRole('button', { name: 'Spiel starten' }).evaluate(doubleTap)
  for (const round of [1, 2]) {
    await expectTichuRound(page, round)
    await enterTichu(page, { firstOut: 'Anna' })
    await page.getByRole('button', { name: 'Runde speichern' }).evaluate(doubleTap)
    await expectTotals(page, { A: String(round * 200) })
  }
  const undo = page.getByRole('button', { name: /^Rückgängig/ })
  await undo.evaluate(doubleTap)
  await expect(undo).toHaveText('Rückgängig: Runde 1 eingetragen')
  await expectTotals(page, { A: '200' })
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Laufende Spiele' }).getByRole('listitem')).toHaveCount(1)
})

test('zwei Tabs: Eine neue Runde überschreibt keine, die inzwischen eingetragen wurde', async ({ page, context }) => {
  await startGame(page, 'Skull King', ['Eva', 'Finn', 'Gina'])
  const other = await context.newPage()
  await other.goto(page.url())
  // Zuerst beide öffnen: Sonst übernimmt das zweite Tab den Zwischenstand des ersten.
  await openRound(page, 1)
  await openRound(other, 1)
  for (const [tab, winner] of [
    [page, 'Eva'],
    [other, 'Finn'],
  ] as const) {
    const values = { Eva: 0, Finn: 0, Gina: 0, [winner]: 1 }
    await enterBids(tab, values)
    await enterTricks(tab, values)
  }
  await saveRound(page)

  await other.getByRole('button', { name: 'Runde speichern' }).click()
  await expect(other.getByRole('alert')).toContainText('Diese Runde wurde bereits eingetragen.')
  await expectTotals(page, { Eva: '20', Finn: '10', Gina: '10' })
})

test('zwei Tabs mit Tichu: Das zweite rückt zur nächsten Runde vor', async ({ page, context }) => {
  await startGame(page, 'Tichu', TEAMS)
  const other = await context.newPage()
  await other.goto(page.url())
  await other.getByRole('button', { name: 'Cleo: Zuerst' }).click()
  await enterTichu(page, { firstOut: 'Anna' })
  await saveRound(page)

  await expectTichuRound(other, 2)
  await expectTotals(other, { A: '200', B: '0' })
  await expect(other.getByRole('button', { name: 'Cleo: Zuerst' })).toHaveAttribute('aria-pressed', 'false')
})

test('voller Speicher: Die Meldung erscheint einmal, die Eingabe bleibt stehen', async ({ page }) => {
  await startGame(page, 'Tichu', TEAMS)
  await expectTichuRound(page, 1)
  await page.evaluate(() => {
    const fail = () => {
      throw new DOMException('voll', 'QuotaExceededError')
    }
    IDBObjectStore.prototype.put = fail
    IDBObjectStore.prototype.add = fail
  })
  await enterTichu(page, { firstOut: 'Anna' })
  // Schon der Zwischenstand scheitert, danach das Speichern mit derselben Meldung.
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button', { name: 'Runde speichern' }).click()
  await page.waitForTimeout(500)
  await expect(page.getByRole('alert')).toHaveText(
    'Der Speicher des Geräts ist voll. Die Änderung wurde nicht gespeichert.',
  )
  await expect(page.getByRole('radio', { name: 'Doppelsieg' })).toBeChecked()
})

/**
 * Telefone kappen die Verbindung zur Datenbank im Hintergrund. `abort`: Der nächste Zugriff bricht ab.
 * `hang`: Er meldet sich nie mehr. Mit `times` trifft es mehrere Zugriffe nacheinander.
 */
async function loseConnection(page: Page, failure: 'abort' | 'hang', mode: 'readonly' | 'readwrite', times = 1) {
  await page.evaluate(
    ({ failure, mode, times }) => {
      let left = times
      // Jeder Zugriff der App beginnt mit get. Dexie bindet `transaction` beim Öffnen, dort griffe die Störung nicht.
      // oxlint-disable-next-line typescript/unbound-method -- unten mit call aufgerufen
      const original = IDBObjectStore.prototype.get
      IDBObjectStore.prototype.get = function (key) {
        const request = original.call(this, key)
        if (this.transaction.mode !== mode || left === 0) return request
        left -= 1
        if (failure === 'abort') {
          queueMicrotask(() => this.transaction.abort())
          return request
        }
        // Die Transaktion bleibt offen und sperrt wie bei einem echten Hänger alle weiteren.
        const spin = () => {
          try {
            this.count().addEventListener('success', spin)
          } catch {
            // Die App hat die Transaktion abgebrochen; WebKit meldet danach noch die letzte Anfrage.
          }
        }
        spin()
        return Object.defineProperty(request, 'onsuccess', { set: () => undefined })
      }
    },
    { failure, mode, times },
  )
}

for (const failure of ['abort', 'hang'] as const) {
  test(`Datenbank ${failure}: Zurück zeigt die Punktetafel statt einer leeren Seite`, async ({ page }) => {
    await startGame(page, 'Skull King', ['Eva', 'Finn', 'Gina'])
    await openRound(page, 1)
    await setStepper(page, 'Ansage Eva', 1)
    await page.waitForTimeout(500)
    await loseConnection(page, failure, 'readonly')
    await page.goBack()
    await expect(page.getByRole('region', { name: 'Punktetafel' })).toBeVisible()
    // Die Seite hört nach der neuen Verbindung weiter auf Änderungen.
    await openRound(page, 1)
    await enterBids(page, { Eva: 1 })
    await enterTricks(page, { Eva: 1 })
    await saveRound(page)
    await expectTotals(page, { Eva: '20', Finn: '10', Gina: '10' })
    await page.getByRole('button', { name: /^Rückgängig/ }).click()
    await expectTotals(page, { Eva: '0' })
  })

  test(`Datenbank ${failure}: Eine Korrektur wird trotzdem genau einmal gespeichert`, async ({ page }) => {
    await startGame(page, 'Tichu', TEAMS)
    await enterTichu(page, { firstOut: 'Anna' })
    await saveRound(page)
    for (const [first, totals] of [
      ['Cleo', { A: '0', B: '200' }],
      ['Anna', { A: '200', B: '0' }],
    ] as const) {
      await page.getByRole('button', { name: 'Runde 1 korrigieren' }).click()
      await page.getByRole('button', { name: `${first}: Zuerst` }).click()
      await page.waitForTimeout(500)
      await loseConnection(page, failure, 'readwrite')
      await saveRound(page)
      await expectTotals(page, totals)
    }
    // Eine doppelt geschriebene Korrektur stünde zweimal im Rückgängig-Verlauf.
    await page.getByRole('button', { name: 'Rückgängig: Runde 1 korrigiert' }).click()
    await expectTotals(page, { A: '0', B: '200' })
  })
}

test('Datenbank antwortet gar nicht mehr: Speichern meldet es und geht danach wieder', async ({ page }) => {
  await startGame(page, 'Skull King', ['Eva', 'Finn', 'Gina'])
  await openRound(page, 1)
  await enterBids(page, { Eva: 1 })
  await enterTricks(page, { Eva: 1 })
  await page.waitForTimeout(500)
  await loseConnection(page, 'hang', 'readwrite', 2)
  const save = page.getByRole('button', { name: 'Runde speichern' })
  await save.click()
  await expect(page.getByRole('alert')).toContainText('Der Speicher antwortet nicht.')
  await save.click()
  await expectTotals(page, { Eva: '20', Finn: '10', Gina: '10' })
})

test('Datenbank antwortet beim Lesen gar nicht mehr: Die Seite bietet das Neuladen an', async ({ page }) => {
  await startGame(page, 'Skull King', ['Eva', 'Finn', 'Gina'])
  await openRound(page, 1)
  await page.waitForTimeout(500)
  await loseConnection(page, 'hang', 'readonly', 2)
  await page.goBack()
  await expect(page.getByText('Wird geladen …')).toBeVisible()
  await page.waitForTimeout(2500)
  await page.getByRole('button', { name: 'Neu laden' }).click()
  await expect(page.getByRole('region', { name: 'Punktetafel' })).toBeVisible()
})

test('Ein Export mit 1000 grossen Spielen lässt sich wieder importieren', async ({ page, browser }) => {
  test.slow()
  const players = Array.from({ length: 8 }, (_, i) => ({ id: crypto.randomUUID(), name: `Spielerin ${i}` }))
  const bonuses = { standard14: 0, black14: 0, mermaidByPirate: 0, pirateBySkullKing: 0, skullKingByMermaid: 0 }
  const rounds = [1, 2, 3, 4, 5, 6, 7, 8, 8, 8].map((cardsDealt) => ({
    cardsDealt,
    results: Object.fromEntries(
      players.map(({ id }, i) => [id, { bid: 0, tricksWon: i === 0 ? cardsDealt : 0, bonuses }]),
    ),
  }))
  await page.goto('/')
  await expect(page.getByRole('list', { name: 'Neues Spiel' })).toBeVisible()
  await page.evaluate(
    (sessions) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('board-game-counter')
        open.onsuccess = () => {
          const write = open.result.transaction('sessions', 'readwrite')
          for (const session of sessions) write.objectStore('sessions').add(session)
          write.onerror = () => reject(write.error)
          write.oncomplete = () => {
            open.result.close()
            resolve()
          }
        }
      }),
    Array.from({ length: 1000 }, (_, i) => ({ ...skullKingSession(`s${i}`), players, rounds })),
  )
  await page.goto('/einstellungen')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: '1000 Spiele exportieren' }).click()

  const context = await browser.newContext()
  const other = await context.newPage()
  await other.goto('/einstellungen')
  await other.getByLabel('Backup-Datei', { exact: true }).setInputFiles(await (await download).path())
  await other.getByRole('button', { name: 'Zusammenführen' }).click()
  await expect(other.getByRole('button', { name: '1000 Spiele exportieren' })).toBeVisible({ timeout: 30_000 })
  await context.close()
})

test('abgeschossener Browser: Die angefangene Runde ist nach dem Neustart ohne Netz noch da', async ({
  playwright,
  browserName,
  baseURL,
}) => {
  const profile = await mkdtemp(join(tmpdir(), 'punktezaehler-'))
  const launch = () => playwright[browserName].launchPersistentContext(profile, { baseURL, locale: 'de-CH' })
  const first = await launch()
  const page = await first.newPage()
  await startGame(page, 'Skull King', ['Eva', 'Finn', 'Gina'])
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await openRound(page, 1)
  await setStepper(page, 'Ansage Finn', 1)
  const url = page.url()
  // So lange dauert der Griff zum Ausschalter mindestens.
  await page.waitForTimeout(500)
  for (const pid of execFileSync('pgrep', ['-f', '--', profile], { encoding: 'utf8' }).trim().split('\n')) {
    try {
      process.kill(Number(pid), 'SIGKILL')
    } catch {
      // Der Kindprozess endete schon mit dem Hauptprozess.
    }
  }
  await first.close().catch(() => undefined)

  const second = await launch()
  await second.setOffline(true)
  const restarted = await second.newPage()
  await restarted.goto(url)
  await expect(restarted.getByRole('group', { name: 'Ansage Finn' }).getByRole('status')).toHaveText('1')
  await second.close()
  await rm(profile, { recursive: true, force: true })
})

/** Liefert den Build aus und auf Wunsch eine neue Version davon. */
async function serveUpdate() {
  const next = await mkdtemp(join(tmpdir(), 'punktezaehler-'))
  await cp('dist', next, { recursive: true })
  const html = await readFile(join(next, 'index.html'), 'utf8')
  await writeFile(join(next, 'index.html'), html.replace('<html', '<html data-version="neu"'))
  const worker = await readFile(join(next, 'sw.js'), 'utf8')
  const changed = worker.replace(/(url:"index\.html",revision:")[^"]+/, '$1neu')
  expect(changed).not.toBe(worker)
  await writeFile(join(next, 'sw.js'), changed)

  let root = 'dist'
  const server = await startServer(() => root)
  const origin = `http://localhost:${(server.address() as AddressInfo).port}`
  return {
    origin,
    publish: () => {
      root = next
    },
    close: async () => {
      server.closeAllConnections()
      server.close()
      await rm(next, { recursive: true, force: true })
    },
  }
}

test('Update: Die neue Version wartet auf Zustimmung und behält die Spiele', async ({ page }) => {
  const { origin, publish, close } = await serveUpdate()
  await page.goto(`${origin}/neu/tichu`)
  for (const [i, name] of TEAMS.entries()) await page.getByRole('textbox', { name: `Spieler ${i + 1}` }).fill(name)
  await page.getByRole('button', { name: 'Spiel starten' }).click()
  await expectTichuRound(page, 1)
  await enterTichu(page, { firstOut: 'Anna' })
  await saveRound(page)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))

  publish()
  await page.reload()
  const version = page.locator('html[data-version=neu]')
  await expect(page.getByText('Neue Version verfügbar')).toBeVisible()
  await expect(version).toHaveCount(0)
  await page.getByRole('button', { name: 'Aktualisieren' }).click()
  await expect(version).toHaveCount(1)
  await expectTotals(page, { A: '200', B: '0' })
  await close()
})

test('Update: Aktualisieren wirkt auch in der ersten Sitzung ohne Service Worker', async ({ page, context }) => {
  const { origin, publish, close } = await serveUpdate()
  const other = await context.newPage()
  // Ohne Neuladen läuft die erste Seite noch ohne Service Worker, die zweite mit.
  for (const tab of [page, other]) {
    await tab.goto(origin)
    await tab.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  }
  publish()
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update()
  })
  for (const tab of [page, other]) await expect(tab.getByText('Neue Version verfügbar')).toBeVisible()
  // Das erste Fenster aktiviert die neue Version und lädt neu, das andere folgt von selbst.
  await page.getByRole('button', { name: 'Aktualisieren' }).click()
  for (const tab of [page, other]) await expect(tab.locator('html[data-version=neu]')).toHaveCount(1)
  await close()
})

test('Update: Ein Fenster ohne Service Worker holt eine schon aktive Version nach', async ({ page, context }) => {
  const { origin, publish, close } = await serveUpdate()
  await page.goto(origin)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  const other = await context.newPage()
  await other.goto(origin)
  publish()
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update()
  })
  await other.getByRole('button', { name: 'Aktualisieren' }).click()
  await expect(other.locator('html[data-version=neu]')).toHaveCount(1)
  await page.getByRole('button', { name: 'Aktualisieren' }).click()
  await expect(page.locator('html[data-version=neu]')).toHaveCount(1)
  await close()
})
