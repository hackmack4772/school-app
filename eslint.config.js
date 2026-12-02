// Expo's recommended rules; Prettier owns formatting so its conflicting rules are switched off.
const { defineConfig } = require('eslint/config')
const expoConfig = require('eslint-config-expo/flat')
const prettier = require('eslint-config-prettier')

module.exports = defineConfig([
  expoConfig,
  prettier,
  // i18next's default instance is the documented API (i18n.use / i18n.changeLanguage)
  { rules: { 'import/no-named-as-default-member': 'off' } },
  { ignores: ['dist/*', 'web-build/*', 'coverage/*', '.expo/*'] },
])
