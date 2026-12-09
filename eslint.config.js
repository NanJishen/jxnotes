import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/**', 'src/vendor/**', 'node_modules/**', 'raw/**', '*.cjs'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'tests/**/*.js', 'vite.config.js', 'public/sw.js'],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.serviceworker, ...globals.node, FileSystemObserver: 'readonly', Sanitizer: 'readonly', Translator: 'readonly', LanguageDetector: 'readonly' },
    },
    rules: {
      'no-var': 'error',
      'prefer-const': 'error',
      'no-undef': 'error',
      'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }],
      'no-empty': 'off',
      'no-useless-escape': 'off',
      'no-prototype-builtins': 'off',
      'no-cond-assign': 'off',
      'no-control-regex': 'off',
      'no-inner-declarations': 'off',
    },
  },
];
