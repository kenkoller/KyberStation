import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));

it('gives no strength to the theme colors that are see-through already', () => {
  // `border-border-subtle/40` makes no CSS, so the line turns out nearly white.
  const wrong = ['components', 'app'].flatMap((dir) =>
    files(join(process.cwd(), dir)).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/[a-z]+-(?:accent-dim|accent-border|border-subtle|border-light)\/\d+/g)].map((m) => `${file}: ${m[0]}`)),
  );
  expect(wrong).toEqual([]);
});
