/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// 결과물은 IIFE 번들 하나다. scripts/package.mjs가 이것을
// 유저스크립트, 크롬 확장, 북마클릿으로 포장한다.
export default defineConfig({
  plugins: [preact({ devToolsEnabled: false, prefreshEnabled: false })],
  build: {
    target: 'es2020',
    outDir: 'dist/core',
    emptyOutDir: true,
    minify: true,
    sourcemap: false,
    lib: {
      entry: 'src/index.ts',
      name: 'PostypeExcel',
      formats: ['iife'],
      fileName: () => 'postype-excel.js',
    },
  },
  test: {
    environment: 'happy-dom',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
  },
});
