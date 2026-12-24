import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const noGames = {
  group: ['**/games/*/**'],
  message: 'Spielmodule nur über src/games/registry.ts verwenden.',
}

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'playwright-report', 'test-results', '.amp'] },
  js.configs.recommended,
  tseslint.configs.strict,
  reactHooks.configs.flat.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  {
    files: ['src/core/**', 'src/data/**', 'src/features/**', 'src/components/**'],
    ignores: ['**/*.test.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [noGames] }] },
  },
)
