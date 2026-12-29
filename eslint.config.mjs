import pluginJs from '@eslint/js'
import pluginNext from '@next/eslint-plugin-next'
import stylistic from '@stylistic/eslint-plugin'
import { globalIgnores } from 'eslint/config'
import importX from 'eslint-plugin-import-x'
import nounsanitized from 'eslint-plugin-no-unsanitized'
import prettier from 'eslint-plugin-prettier'
import pluginReact from 'eslint-plugin-react'
import unicorn from 'eslint-plugin-unicorn'
import globals from 'globals'
import tseslint from 'typescript-eslint'

/** @type {import('eslint').Linter.Config[]} */
export default [
  { files: ['**/*.{js,mjs,cjs,ts,jsx,tsx}'] },
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  { settings: { react: { version: 'detect' } } },
  pluginJs.configs.recommended,
  ...tseslint.configs.recommended,
  pluginReact.configs.flat.recommended,
  unicorn.configs.recommended,
  nounsanitized.configs.recommended,
  {
    plugins: {
      '@next/next': pluginNext,
      '@stylistic': stylistic,
      import: importX,
      prettier,
    },
    rules: {
      ...pluginNext.configs.recommended.rules,
      ...pluginNext.configs['core-web-vitals'].rules,
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      camelcase: 'error',
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
      '@stylistic/space-before-function-paren': [
        'error',
        { anonymous: 'always', named: 'never', asyncArrow: 'always' },
      ],
      '@stylistic/max-len': [
        'error',
        {
          code: 100,
          ignoreUrls: true,
          ignoreStrings: true,
          ignoreTemplateLiterals: true,
        },
      ],
      '@stylistic/no-trailing-spaces': 'error',
      '@stylistic/no-multiple-empty-lines': [
        'error',
        { max: 1, maxEOF: 0, maxBOF: 0 },
      ],
      '@stylistic/no-mixed-spaces-and-tabs': 'error',
      '@stylistic/no-multi-spaces': 'error',
      'no-alert': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-duplicate-imports': 'error',
      'react/display-name': 0,
      'react/no-unknown-property': 'off',
      'react/jsx-props-no-multi-spaces': 'error',
      'react/jsx-max-props-per-line': [1, { maximum: 1, when: 'multiline' }],
      'react/prop-types': 0,
      'react/react-in-jsx-scope': 'off',
      'unicorn/no-lonely-if': 'error',
      'unicorn/filename-case': [
        'error',
        // Integration tests go in __tests__ directories, as CLAUDE.md says.
        // The pattern skips the case check for the files in them too, which
        // are named for what they test
        { case: 'kebabCase', ignore: ['^__tests__$'] },
      ],
      'unicorn/prevent-abbreviations': 'off',
      'import/no-unresolved': 'off',
      'import/no-duplicates': ['error', { considerQueryString: true }],
      'import/newline-after-import': 'error',
      'import/order': [
        'error',
        {
          pathGroups: [
            { pattern: 'react', group: 'external', position: 'before' },
          ],
          pathGroupsExcludedImportTypes: ['react', 'type'],
          groups: [
            'builtin',
            'external',
            'internal',
            'parent',
            'sibling',
            'index',
            'object',
            'unknown',
            'type',
          ],
          'newlines-between': 'never',
          alphabetize: { order: 'asc', caseInsensitive: true },
        },
      ],
      'import/no-restricted-paths': [
        'warn',
        {
          zones: [
            {
              target: './src/types/**/*',
              from: './src/@(components|app|utils|constants|hooks|db|schemas)/**/*',
            },
            {
              target: './src/constants/**/*',
              from: './src/@(components|app|utils|hooks|db|schemas)/**/*',
            },
            {
              target: './src/utils/**/*',
              from: './src/@(components|app|hooks|schemas|db)/**/*',
            },
            {
              target: './src/db/**/*',
              from: './src/@(components|app|hooks|schemas)/**/*',
            },
            {
              target: './src/schemas/**/*',
              from: './src/@(components|app|hooks)/**/*',
            },
            {
              target: './src/hooks/**/*',
              from: './src/@(components|app)/**/*',
            },
            { target: './src/components/**/*', from: './src/@(app)/**/*' },
            // Server code, such as AI reading, never reaches the browser
            { target: './src/components/**/*', from: './src/server/**/*' },
          ],
        },
      ],
      'import/no-cycle': ['error', { maxDepth: 1 }],
      'import/no-self-import': 'error',
      'import/no-useless-path-segments': 'error',
      'prettier/prettier': [
        'error',
        {
          arrowParens: 'avoid',
          bracketSpacing: true,
          endOfLine: 'auto',
          jsxSingleQuote: true,
          printWidth: 80,
          semi: false,
          singleQuote: true,
          tabWidth: 2,
          trailingComma: 'all',
        },
      ],
    },
  },
  // Components run in the browser: they never import server code, such as
  // the AI that reads pages, nor an AI SDK. The zone above says the same,
  // but import/no-restricted-paths only sees imports a resolver finds, and
  // none is set up for TypeScript, so this checks the import paths as written
  {
    files: ['src/components/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'ai', message: 'Components never call AI.' }],
          patterns: [
            {
              regex: String.raw`^(?:@/|(?:\.\./)+)server(?:/|$)`,
              message: 'Server code never reaches the browser.',
            },
            {
              group: ['ai/*', '@ai-sdk/*'],
              message: 'Components never call AI.',
            },
          ],
        },
      ],
      // The same for import(), which no-restricted-imports doesn't check.
      // \x2F is "/", which a selector's regex can't hold as it is.
      'no-restricted-syntax': [
        'error',
        {
          selector: String.raw`ImportExpression[source.value=/^(?:@\x2F|(?:\.\.\x2F)+)server(?:\x2F|$)/]`,
          message: 'Server code never reaches the browser.',
        },
        {
          selector: String.raw`ImportExpression[source.value=/^(?:ai|@ai-sdk\x2F.*|ai\x2F.*)$/]`,
          message: 'Components never call AI.',
        },
      ],
    },
  },
  // The recipe checker people add to their own AI assistant (MCP) never
  // calls AI and keeps nothing: it imports no AI SDK, no Prisma, nothing from
  // @/lib or @/app (which reach the database and sign-in), no components and
  // no other server code. As above, the paths are checked as written, so
  // `../`, which would leave the folder unseen, isn't allowed
  {
    files: ['src/server/recipe-connector/**/*.ts', 'src/app/api/mcp/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'ai', message: 'The recipe checker never calls AI.' },
          ],
          patterns: [
            {
              group: ['ai/*', '@ai-sdk/*'],
              message: 'The recipe checker never calls AI.',
            },
            {
              regex: String.raw`^(?:@|\.)?prisma(?:/|$)`,
              message: 'The recipe checker keeps nothing.',
            },
            {
              regex: '^@/(?:lib|app)(?:/|$)',
              message:
                'The recipe checker keeps nothing: @/lib and @/app reach the database.',
            },
            {
              regex: '^@/components(?:/|$)',
              message: 'The recipe checker imports no components.',
            },
            {
              regex: '^@/server/(?!recipe-connector(?:/|$))',
              message:
                'The recipe checker imports no other server code, such as the database.',
            },
            {
              regex: String.raw`^\.\./`,
              message:
                'Import from outside the recipe checker with @/, so these rules see it.',
            },
          ],
        },
      ],
      // The same for import(). \x2F is "/", as above
      'no-restricted-syntax': [
        'error',
        {
          selector: String.raw`ImportExpression[source.value=/^(?:ai|ai\x2F.*|@ai-sdk\x2F.*)$/]`,
          message: 'The recipe checker never calls AI.',
        },
        {
          selector: String.raw`ImportExpression[source.value=/^(?:@|\.)?prisma(?:\x2F|$)/]`,
          message: 'The recipe checker keeps nothing.',
        },
        {
          selector: String.raw`ImportExpression[source.value=/^@\x2F(?:lib|app)(?:\x2F|$)/]`,
          message:
            'The recipe checker keeps nothing: @/lib and @/app reach the database.',
        },
        {
          selector: String.raw`ImportExpression[source.value=/^@\x2Fcomponents(?:\x2F|$)/]`,
          message: 'The recipe checker imports no components.',
        },
        {
          selector: String.raw`ImportExpression[source.value=/^@\x2Fserver\x2F(?!recipe-connector(?:\x2F|$))/]`,
          message:
            'The recipe checker imports no other server code, such as the database.',
        },
        {
          selector: String.raw`ImportExpression[source.value=/^\.\.\x2F/]`,
          message:
            'Import from outside the recipe checker with @/, so these rules see it.',
        },
      ],
    },
  },
  // The Chrome extension runs in the browser, with the extension APIs
  {
    files: ['extension/**/*.js'],
    languageOptions: { globals: globals.webextensions },
  },
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // What `npm run extension` builds
    'extension/dist/**',
    // What `npm run test:coverage` writes
    'coverage/**',
    // The service worker, as `next build` builds it from src/service-worker
    'public/sw.js',
  ]),
].filter(Boolean)
