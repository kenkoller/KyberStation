import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// A color like rgb(var(--accent)) only works when the variable holds three
// numbers. With a variable that doesn't exist, or that holds a finished color,
// the browser drops the whole rule and the border or highlight is gone.

const ROOT = join(__dirname, '..');
const css = readFileSync(join(ROOT, 'app/globals.css'), 'utf8');

function filesIn(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return e.name === 'marketing' || e.name === 'landing' ? [] : filesIn(path);
    return path.endsWith('.tsx') ? [path] : [];
  });
}

describe('theme colors', () => {
  it('uses only variables that hold three numbers inside rgb()', () => {
    const wrong: string[] = [];
    for (const file of filesIn(join(ROOT, 'components'))) {
      for (const [, name, fallback] of readFileSync(file, 'utf8').replace(/\/\/ .*$|^\s*\*.*$/gm, '').matchAll(/rgb\(var\(--([a-z0-9-]+)(,?)/g)) {
        const values = [...css.matchAll(new RegExp(`--${name}:\\s*([^;]+);`, 'g'))].map((m) => m[1]);
        if (fallback && values.length === 0) continue;
        const triple = values.length > 0 && values.every((v) => /^(\d+ \d+ \d+|var\(--[a-z0-9-]+\))$/.test(v.trim()));
        if (!triple) wrong.push(`${file.slice(ROOT.length + 1)}: --${name}`);
      }
    }
    expect([...new Set(wrong)]).toEqual([]);
  });
});
