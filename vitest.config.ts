import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // Vitest/Vite misresolves `node:sqlite` on some Node versions; route
      // it through a shim that loads it via Node's native resolver.
      'node:sqlite': path.resolve(__dirname, './server/shims/sqlite.ts'),
    },
  },
  ssr: {
    external: ['node:sqlite', 'sqlite', 'mysql2'],
  },
  test: {
    environment: 'node',
    include: ['server/**/*.test.ts'],
  },
});
