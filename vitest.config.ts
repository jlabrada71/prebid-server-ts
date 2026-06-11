import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['test/**/*.test.ts'],
    // Vitest's own module runner resolves .ts files by TypeScript path,
    // which is required because existing test files import without .js extensions.
    // viteModuleRunner:false (pure Node ESM) cannot resolve extensionless imports.
  },
});
