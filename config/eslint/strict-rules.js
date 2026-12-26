/** @type {import("eslint").Linter.RulesRecord} */
export const strictRules = {
  '@typescript-eslint/no-unused-vars': [
    'error',
    {
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
      caughtErrorsIgnorePattern: '^_',
      ignoreRestSiblings: true,
    },
  ],
  '@typescript-eslint/no-explicit-any': 'warn',
  '@typescript-eslint/consistent-type-imports': [
    'error',
    { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
  ],
  '@typescript-eslint/no-floating-promises': 'error',
  '@typescript-eslint/await-thenable': 'error',
  '@typescript-eslint/return-await': 'error',

  'perfectionist/sort-imports': [
    'error',
    {
      type: 'natural',
      order: 'asc',
      internalPattern: ['^@/.+'],
      groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index', 'style'],
    },
  ],
  'no-duplicate-imports': 'off',

  'unicorn/filename-case': ['error', { case: 'kebabCase', ignore: ['\\.d\\.ts$', '^App\\.tsx$'] }],
  'unicorn/no-useless-undefined': 'error',
  'unicorn/prefer-structured-clone': 'error',
  'unicorn/prefer-export-from': 'error',
  'unicorn/no-array-method-this-argument': 'warn',
  'unicorn/prefer-spread': 'warn',
  'unicorn/no-array-push-push': 'warn',

  'sonarjs/cognitive-complexity': ['warn', 15],
  'sonarjs/no-identical-functions': 'error',
  'sonarjs/no-collapsible-if': 'error',
  'sonarjs/no-unused-collection': 'error',

  eqeqeq: ['error', 'always'],
  'no-console': ['warn', { allow: ['warn', 'error', 'info'] }],
  'no-var': 'error',
  'prefer-const': 'error',
  'prefer-template': 'error',
  'object-shorthand': 'error',
  'arrow-body-style': ['error', 'as-needed'],

  'no-restricted-syntax': [
    'error',
    { selector: 'DoWhileStatement', message: 'Используйте for или for...of' },
    { selector: 'ForInStatement', message: 'Используйте Object.keys() + for...of' },
    { selector: 'LabeledStatement', message: 'Используйте функции с return' },
  ],
};
