import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      // 1. Алиасы исправляют "битые" импорты внутри библиотеки
      'fp-ts/Either': 'fp-ts/lib/Either.js',
      'fp-ts/Option': 'fp-ts/lib/Option.js',
      'fp-ts/function': 'fp-ts/lib/function.js',
      'fp-ts/Apply': 'fp-ts/lib/Apply.js',
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    server: {
      deps: {
        // 2. КРИТИЧНО ВАЖНО: Заставляем Vitest обрабатывать эту библиотеку,
        // чтобы он увидел и применил алиасы выше.
        inline: ['@tma.js/init-data-node'],
      },
    },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'dist/', '**/*.test.ts', '**/*.spec.ts'],
    },
  },
})
