import { createRandom, playSkullKingRound, playTichuRound, playWizardRound } from '../simulator'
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

// Der Simulator zählt die Punkte aus gespielten Karten. Die App muss auf dieselben Zahlen kommen.

const format = (points: number) => String(points).replace('-', '−')
const BONUSES = [
  '14 in Gelb, Grün, Violett',
  'Schwarze 14',
  'Meerjungfrau durch Pirat',
  'Pirat durch Skull King',
  'Skull King durch Meerjungfrau',
]

// Die Partien zu viert und zu fünft enthalten jede Bonusart ihrer Ausgabe mindestens einmal.
for (const [highestCard, count, seed] of [
  [14, 2, 2028],
  [14, 5, 20],
  [14, 8, 2034],
  [13, 4, 14],
] as const) {
  test(`Skull King mit Karten bis ${highestCard} zu ${count}: simulierte Partie über die Oberfläche`, async ({
    page,
  }) => {
    test.setTimeout(180_000)
    const random = createRandom(seed)
    const names = ['Eva', 'Finn', 'Gina', 'Hugo', 'Ida', 'Jan', 'Kim', 'Leo'].slice(0, count)
    const totals = names.map(() => 0)
    const usedBonuses = new Set<number>()
    await startGame(page, 'Skull King', names, highestCard)
    for (let round = 1; round <= 10; round++) {
      const results = playSkullKingRound(random, count, round, highestCard)
      const byName = (value: (result: (typeof results)[number]) => number) =>
        Object.fromEntries(results.map((result, i) => [names[i], value(result)]))
      await openRound(page, round)
      await enterBids(
        page,
        byName((result) => result.bid),
      )
      await enterTricks(
        page,
        byName((result) => result.tricks),
      )
      for (const [i, { bid, tricks, captures, points }] of results.entries()) {
        const name = names[i] ?? ''
        // Bei verfehlter Ansage gibt es kein Bonusfeld.
        if (bid === tricks && bid > 0 && captures.some((captured) => captured > 0)) {
          await page.getByText(`Bonus ${name}`).click()
          for (const [b, captured] of captures.entries()) {
            if (captured === 0) continue
            await setStepper(page, `${BONUSES[b]}, ${name}`, captured)
            usedBonuses.add(b)
          }
        }
        totals[i] = (totals[i] ?? 0) + points
      }
      await saveRound(page)
      await expectTotals(page, Object.fromEntries(names.map((name, i) => [name, format(totals[i] ?? 0)])))
    }
    if (count === 5) expect(usedBonuses.size).toBe(BONUSES.length)
    if (highestCard === 13) expect([...usedBonuses].sort((a, b) => a - b)).toEqual([3, 4])
    const best = Math.max(...totals)
    const winner = names[totals.indexOf(best)] ?? ''
    await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText(`Sieg: ${winner}`)
  })
}

// Diese Partie enthält Bombe und Wolke.
test('Wizard mit Sonderkarten zu 6: simulierte Partie über die Oberfläche', async ({ page }) => {
  test.setTimeout(180_000)
  const random = createRandom(1)
  const names = ['Eva', 'Finn', 'Gina', 'Hugo', 'Ida', 'Jan']
  const totals = names.map(() => 0)
  let bombs = 0
  let clouds = 0
  await startGame(page, 'Wizard', names, 'Mit')
  for (let round = 1; round <= 10; round++) {
    const { bombed, results } = playWizardRound(random, 6, round, true)
    await openRound(page, round)
    await enterBids(page, Object.fromEntries(results.map(({ bid }, i) => [names[i], bid])))
    await enterTricks(page, Object.fromEntries(results.map(({ tricks }, i) => [names[i], tricks])))
    if (bombed > 0) await setStepper(page, 'Stiche mit Bombe', bombed)
    for (const [i, { bid, cloud, points }] of results.entries()) {
      if (cloud !== 0) await setStepper(page, `Ansage mit Wolke ${names[i]}`, bid + cloud)
      totals[i] = (totals[i] ?? 0) + points
      if (cloud !== 0) clouds += 1
    }
    bombs += bombed
    await saveRound(page)
    await expectTotals(page, Object.fromEntries(names.map((name, i) => [name, format(totals[i] ?? 0)])))
  }
  expect(Math.min(bombs, clouds)).toBeGreaterThan(0)
  const winner = names[totals.indexOf(Math.max(...totals))] ?? ''
  await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText(`Sieg: ${winner}`)
})

test('Tichu: simulierte Partie über die Oberfläche', async ({ page }) => {
  test.slow()
  const random = createRandom(7)
  const names = ['Anna', 'Ben', 'Cleo', 'Dan']
  const labels = { none: 'Keine', small: 'Tichu', grand: 'Grosses' } as const
  const total: [number, number] = [0, 0]
  await startGame(page, 'Tichu', names)
  for (let round = 1; Math.max(...total) < 1000 || total[0] === total[1]; round++) {
    const { firstOut, calls, cards, points } = playTichuRound(random)
    await expectTichuRound(page, round)
    const called = Object.fromEntries(calls.map((call, seat) => [names[seat], labels[call]]))
    await enterTichu(page, { firstOut: names[firstOut] ?? '', calls: called, cards })
    await saveRound(page)
    total[0] += points[0]
    total[1] += points[1]
    await expectTotals(page, { A: format(total[0]), B: format(total[1]) })
  }
  const winner = total[0] > total[1] ? 'Anna & Ben' : 'Cleo & Dan'
  await expect(page.getByRole('region', { name: 'Ergebnis' })).toContainText(`Sieg: ${winner}`)
})
