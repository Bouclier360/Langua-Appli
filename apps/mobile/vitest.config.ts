import { defineConfig } from 'vitest/config';

// Only platform-independent logic is unit-tested here (no React Native runtime in Node).
export default defineConfig({
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
