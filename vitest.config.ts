import { defineConfig } from 'vitest/config';

// Whole matches in every house take a while on a slow computer.
export default defineConfig({ test: { include: ['test/**/*.test.ts'], testTimeout: 60_000 } });
