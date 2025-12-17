import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['./src/index.ts'],
  format: ['esm', 'cjs'],
  outDir: 'dist',
  dts: true,
  clean: true,
  sourcemap: true,
  minify: false,
  treeshake: true,
  platform: 'browser',
  external: [
    '@tma.js/sdk',
    '@tma.js/types',
  ],
})
