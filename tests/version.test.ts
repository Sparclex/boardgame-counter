import { readFile } from 'node:fs/promises'
import { expect, it } from 'vite-plus/test'
import { version } from '../package.json'

it('Der neueste Eintrag im CHANGELOG beschreibt die Version aus package.json', async () => {
  const changelog = await readFile(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
  expect(/^## (\d+\.\d+\.\d+)/m.exec(changelog)?.[1]).toBe(version)
})
