// What people read about KyberStation. The website counts most things itself,
// and nothing says how many ready-made blades there are.

import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ALL_PRESETS } from '@kyberstation/presets';
import * as communityPage from '@/app/community/page';
import * as advancedGuide from '@/app/docs/advanced/page';
import * as firstBladeGuide from '@/app/docs/first-blade/page';
import * as howToGuide from '@/app/docs/how-to/page';
import * as onYourSaberGuide from '@/app/docs/on-your-saber/page';
import * as docsPage from '@/app/docs/page';
import * as faqPage from '@/app/faq/page';
import * as featuresPage from '@/app/features/page';
import * as galleryPage from '@/app/gallery/page';
import * as homePage from '@/app/page';
import * as showcasePage from '@/app/showcase/page';
import { INTERACTIVE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { COUNTS } from '@/lib/marketing/counts';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {} }), usePathname: () => '/' }));

const PAGES: Record<string, { default: ComponentType; metadata?: unknown }> = {
  home: homePage,
  features: featuresPage,
  FAQ: faqPage,
  community: communityPage,
  showcase: showcasePage,
  gallery: galleryPage,
  docs: docsPage,
  'first blade guide': firstBladeGuide,
  'on your saber guide': onYourSaberGuide,
  'how-to guide': howToGuide,
  'advanced guide': advancedGuide,
};

const read = (path: string) => readFileSync(join(__dirname, '../../..', path), 'utf8');
const README = read('README.md');

describe('README', () => {
  it('interactive styles are named, all of them', () => {
    const line = README.split('\n').find((l) => l.includes('Twenty-four react'))!;
    expect(INTERACTIVE_STYLES).toHaveLength(24);
    for (const style of INTERACTIVE_STYLES) expect(line).toContain(style.label);
  });
});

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
  });
});

describe('how many ready-made blades there are', () => {
  /** "534 presets", "over 500 ready-made blades", "300+ designs". */
  const A_COUNT = /\b\d[\d,]*\+? (?:[a-z-]+ ){0,2}(?:presets|blades|designs)\b/gi;
  /** Decks tried on the bench, which don't grow with the library. */
  const BENCH_DECKS = ['11 presets', '30 designs'];
  const countsIn = (text: string) =>
    [...(text.match(A_COUNT) ?? []), ...(text.match(new RegExp(`\\b${ALL_PRESETS.length}\\b`, 'g')) ?? [])].filter(
      (found) => !BENCH_DECKS.includes(found),
    );

  it('finds one when it is there', () => {
    expect(countsIn('Browse 534 ready-made blades.')).not.toEqual([]);
    expect(countsIn(`Search ${ALL_PRESETS.length} of them`)).not.toEqual([]);
  });

  it('README does not say, as we add them often', () => {
    expect(countsIn(README)).toEqual([]);
  });

  it.each(Object.entries(PAGES))('%s does not say either', (_, page) => {
    const markup = renderToStaticMarkup(createElement(page.default));
    const said = markup
      .replace(/<(style|script)\b.*?<\/\1>/gs, ' ')
      .replace(/<[^>]*?\b(?:title|alt|placeholder|aria-label)="([^"]*)"[^>]*>/g, ' $1 ')
      .replace(/<[^>]+>/g, ' ');
    expect(said.length).toBeGreaterThan(200);
    expect(countsIn(said)).toEqual([]);
    expect(countsIn(JSON.stringify(page.metadata ?? {}))).toEqual([]);
  });
});
