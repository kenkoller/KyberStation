// What the live site gets for building software in the browser, and the page
// that says whose work it is.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '../../..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const { release, files } = JSON.parse(read('scripts/browser-builder/live-pack.json')) as {
  release: string;
  files: { name: string; bytes: number; sha256: string }[];
};

describe('the compiler of the live site', () => {
  it('is fetched and checked before the site is built', () => {
    const steps = read('.github/workflows/deploy.yml');
    expect(steps.indexOf('fetch-pack.mjs')).toBeGreaterThan(0);
    expect(steps.indexOf('fetch-pack.mjs')).toBeLessThan(steps.indexOf('pnpm build'));
  });

  it('is complete: the list, the compiler, its headers and the pack for a V3', () => {
    expect(release).toMatch(/^[\w.-]+$/);
    const names = files.map((f) => f.name);
    for (const part of [/^compiler\.json$/, /^llvm-\w+\.wasm$/, /^headers-\w+\.pack$/, /^v3-\w+\.pack$/]) {
      expect(names.filter((n) => part.test(n)), String(part)).toHaveLength(1);
    }
    for (const { name, sha256 } of files) {
      expect(sha256).toMatch(/^[0-9a-f]{64}$/);
      // The page asks for a file by a name that changes with what is in it.
      if (name !== 'compiler.json') expect(name).toContain(sha256.slice(0, 12));
    }
  });
});

describe('the licenses page', () => {
  const page = read('apps/web/app/licenses/page.tsx');

  it('links only to texts that are there', () => {
    const texts = [...page.matchAll(/'(?:\/licenses\/)?([\w.-]+\.txt)'/g)].map((m) => m[1]!);
    expect(new Set(texts).size).toBeGreaterThanOrEqual(8);
    expect(texts.filter((name) => !existsSync(join(root, 'apps/web/public/licenses', name)))).toEqual([]);
  });

  it('names everything the browser downloads', () => {
    for (const work of ['ProffieOS', 'Arduino core', 'GCC', 'Newlib', 'Clang', 'wasi-libc']) expect(page).toContain(work);
  });
});
