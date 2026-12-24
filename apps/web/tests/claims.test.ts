// The numbers people read about KyberStation. The website counts them itself;
// README is plain text, so this test compares it with the code.

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COMBAT_EFFECTS } from '@/components/editor/combat-effects/effectCatalog';
import { INTERACTIVE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { COUNTS } from '@/lib/marketing/counts';

const read = (path: string) => readFileSync(join(__dirname, '../../..', path), 'utf8');
const README = read('README.md');

/** Every number that stands in front of these words. */
const numbers = (text: string, words: string) =>
  [...text.matchAll(new RegExp(`(\\d[\\d,]*)(?:\\*\\*)? (?:\\*\\*)?${words}`, 'gi'))].map((m) => Number(m[1].replace(',', '')));

describe('README counts', () => {
  it.each([
    ['blade styles', COUNTS.styles],
    ['style implementations', COUNTS.styles],
    ['ignitions', COUNTS.ignitions],
    ['retractions', COUNTS.retractions],
    ['looks', COUNTS.effectLooks],
    ['presets', COUNTS.presets],
    ['sources', COUNTS.routeSources],
    ['sliders', COUNTS.routeSliders],
    ['effects with', COMBAT_EFFECTS.length],
  ] as const)('%s', (words, count) => {
    const written = numbers(README, words).filter((n) => !(words === 'ignitions' && n === XENOPIXEL_IGNITIONS));
    const deck = words === 'presets' ? written.filter((n) => n !== BENCH_DECK) : written;
    expect(deck.length, `README says how many ${words}`).toBeGreaterThan(0);
    for (const n of deck) expect(n).toBe(count);
  });

  it('interactive styles are named, all of them', () => {
    const line = README.split('\n').find((l) => l.includes('Twenty-four react'))!;
    expect(INTERACTIVE_STYLES).toHaveLength(24);
    for (const style of INTERACTIVE_STYLES) expect(line).toContain(style.label);
  });
});

/** 12 ignitions a Xenopixel V3 has, and the 11 presets tried on the bench. */
const XENOPIXEL_IGNITIONS = 12;
const BENCH_DECK = 11;

describe('what has been tried on a saber', () => {
  const pages = ['README.md', 'docs/HARDWARE_COMPATIBILITY.md'];

  it.each(pages)('%s says that only the two 89sabers boards have been tried', (page) => {
    expect(read(page)).toMatch(/one board of each/);
    expect(read(page)).toMatch(/not (been )?tried on (a|any) saber yet|None of it has been tried|none of it has been tried/i);
  });

  it.each([...pages, 'docs/FLASH_GUIDE.md'])('%s does not promise what nobody has checked', (page) => {
    expect(read(page)).not.toMatch(/any modern browser|most modern vendor sabers|KR v3\+ likely|every existing tool/i);
  });
});

describe('the website', () => {
  it('counts everything', () => {
    for (const [name, count] of Object.entries(COUNTS)) expect(count, name).toBeGreaterThan(0);
    expect(COUNTS.starWarsPresets + COUNTS.otherWorldPresets + COUNTS.ownPresets).toBe(COUNTS.presets);
  });
});
