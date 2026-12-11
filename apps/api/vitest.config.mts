import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // Las pruebas de aislamiento usan la base de datos local (migrada y con semilla).
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
