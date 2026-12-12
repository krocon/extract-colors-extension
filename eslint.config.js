import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'artifacts/', 'node_modules/', 'doc/', 'publish/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.webextensions, EyeDropper: 'readonly' }
    },
    rules: {
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }]
    }
  },
  {
    files: ['src/js/inject/**/*.js'],
    languageOptions: { sourceType: 'script' }
  },
  {
    files: ['scripts/**/*.mjs', 'test/**/*.js', 'test/**/*.mjs', 'eslint.config.js'],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: { ...globals.node } }
  },
  {
    files: ['test/e2e/**/*.mjs', 'scripts/store-screenshots.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, ...globals.webextensions } }
  }
];
