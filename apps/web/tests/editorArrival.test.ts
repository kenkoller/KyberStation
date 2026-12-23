import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { arrivedWithIntent } from '@/lib/editorArrival';

const at = (search: string, hash = '') => arrivedWithIntent({ search, hash });

describe('arrivedWithIntent', () => {
  it('is true for shared designs, presets and the wizard', () => {
    expect(at('?s=JED.abc123')).toBe(true);
    expect(at('?preset=luke-rotj')).toBe(true);
    expect(at('?wizard=1')).toBe(true);
    expect(at('', '#eJyrVkrKz1ayUkpKLFKqBQA')).toBe(true);
  });

  it('is false for a plain visit, so first-run setup still shows', () => {
    expect(at('')).toBe(false);
    expect(at('?tab=output')).toBe(false);
    expect(at('?wizard=0')).toBe(false);
    expect(at('', '#top')).toBe(false);
  });
});

describe('editor page', () => {
  // In a production build a router.replace back to /editor remounts the page
  // after the link's parameters are gone, and first-run setup appears.
  it('never navigates to itself to clean up the address', () => {
    const source = readFileSync(join(__dirname, '../app/editor/page.tsx'), 'utf8');
    expect(source).not.toMatch(/router\.(replace|push)\([^)]*\/editor/);
  });
});
