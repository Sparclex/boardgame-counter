import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

/** Wie `test`, scheitert aber auch bei Abstürzen und Konsolenfehlern, etwa CSP-Verstössen. */
export const test = base.extend<{ failOnErrors: undefined }>({
  failOnErrors: [
    async ({ context }, use) => {
      const problems: string[] = []
      context.on('weberror', (error) => problems.push(error.error().message))
      context.on('console', (message) => {
        // offline.spec.ts ruft diese Adresse absichtlich ohne Netz auf.
        const expected = `${message.text()} ${message.location().url}`.includes('/nicht-im-cache')
        if (message.type() === 'error' && !expected) problems.push(message.text())
      })
      await use(undefined)
      if (problems.length > 0) throw new Error(`Fehler im Browser:\n${problems.join('\n')}`)
    },
    { auto: true },
  ],
})
