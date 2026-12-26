import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const thisDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      // The workspace uses node-linker=hoisted with symlink=false, so
      // workspace packages aren't linked into node_modules. Alias the
      // engine source directly so tests/helpers/ and tests/typeIdentity.test.ts
      // can `import { ... } from '@kyberstation/engine'`.
      '@kyberstation/engine': path.resolve(thisDir, '../engine/src/index.ts'),
      '@kyberstation/presets': path.resolve(thisDir, '../presets/src/index.ts'),
      '@kyberstation/template-eval': path.resolve(thisDir, '../template-eval/src/index.ts'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    // Some tests go through every ignition and pace. GitHub's machine needs more than 5 s for that.
    testTimeout: 15000,
  },
});
