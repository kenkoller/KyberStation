// The menu of the site and its footer: the same four places everywhere, and a
// way to every other page.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MarketingFooter } from '@/components/marketing/MarketingFooter';
import { MarketingHeader, MarketingMenu, NAV_LINKS } from '@/components/marketing/MarketingHeader';
import { FOOTER_GROUPS } from '@/components/marketing/siteLinks';

const links = (markup: string) =>
  [...markup.matchAll(/<a[^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map((m) => `${m[2]!.replace(/<[^>]+>/g, '')} ${m[1]}`);

describe('the menu of the site', () => {
  it('has the same four places above the title of the home page and in the footer', () => {
    const four = NAV_LINKS.map((l) => `${l.label} ${l.href}`);
    expect(four).toEqual(['Gallery /gallery', 'Editor /editor', 'Guides /docs', 'My blades /gallery#my-blades']);
    expect(links(renderToStaticMarkup(createElement(MarketingMenu)))).toEqual(four);
    expect(links(renderToStaticMarkup(createElement(MarketingFooter)))).toEqual(expect.arrayContaining(four));
  });

  it('leads to the editor once: as a button in the header, or as a word', () => {
    const toEditor = (button: boolean) =>
      links(renderToStaticMarkup(createElement(MarketingHeader, { button }))).filter((l) => l.endsWith('/editor'));
    expect(toEditor(true)).toEqual(['Design a blade /editor']);
    expect(toEditor(false)).toEqual(['Editor /editor']);
  });

  it('marks where you are', () => {
    const markup = renderToStaticMarkup(createElement(MarketingHeader, { active: 'docs' }));
    expect(markup.match(/aria-current="page"/g)).toHaveLength(1);
    expect(markup).toMatch(/<a(?=[^>]*aria-current="page")[^>]*href="\/docs"/);
  });
});

describe('the footer', () => {
  const others = FOOTER_GROUPS.flatMap((g) => g.links);

  it('has every page that is not in the menu', () => {
    const own = others.map((l) => l.href);
    for (const href of ['/changelog', '/community', '/faq', '/licenses', '/m', 'https://github.com/kenkoller/KyberStation/issues']) {
      expect(own, href).toContain(href);
    }
  });

  it('leads only to pages that exist', () => {
    const missing = [...NAV_LINKS, ...others]
      .filter((l) => l.href.startsWith('/'))
      .filter((l) => !existsSync(join(__dirname, '../app', l.href.split('#')[0]!, 'page.tsx')));
    expect(missing).toEqual([]);
  });
});
