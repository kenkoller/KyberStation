// @vitest-environment jsdom
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EFFECT_LOOKS, generateStyleCode, LOOK_EFFECTS, PACES } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import AdvancedGuide from '@/app/docs/advanced/page';
import FirstBladeGuide from '@/app/docs/first-blade/page';
import UpdateModeGuide from '@/app/docs/update-mode/page';
import HowToGuide from '@/app/docs/how-to/page';
import OnYourSaberGuide from '@/app/docs/on-your-saber/page';
import DocsPage from '@/app/docs/page';
import { REFERENCE, STYLE_COUNT } from '@/components/docs/referenceData';
import { searchReference } from '@/components/docs/searchReference';
import { COMBAT_EFFECTS } from '@/components/editor/combat-effects';
import { STYLE_PARAMS } from '@/components/editor/blade-style/styleCatalog';
import { GUIDES, type GuideSlug } from '@/components/guides/guides';
import { SECTION_HELP } from '@/lib/sectionHelp';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

const web = join(__dirname, '..');
const guideRoutes = GUIDES.map((g) => `/docs/${g.slug}`);
const GUIDE_PAGES: Record<GuideSlug, () => JSX.Element> = {
  'first-blade': FirstBladeGuide,
  'on-your-saber': OnYourSaberGuide,
  'update-mode': UpdateModeGuide,
  'how-to': HowToGuide,
  advanced: AdvancedGuide,
};
const search = (value: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
const titles = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent);
/** The list of contents for wide windows. Small ones have the same list in a fold. */
const contentsBeside = () => {
  const all = screen.getAllByRole('navigation', { name: 'On this page', hidden: true });
  return within(all.find((nav) => !nav.closest('details'))!).queryAllByRole('link', { hidden: true });
};
const everything = JSON.stringify(REFERENCE);
const itemsOf = (id: string, part: string) =>
  REFERENCE.find((s) => s.id === id)!.parts.find((p) => p.title?.startsWith(part))!.items!;

// jsdom has none.
Element.prototype.scrollIntoView = vi.fn();

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('the docs page', () => {
  it('links to every guide, above the reference', () => {
    render(<DocsPage />);
    const guides = within(screen.getByRole('region', { name: 'Guides' }));
    expect(guides.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(guideRoutes);
  });

  it('shows the whole reference, and its contents lead to each section', () => {
    render(<DocsPage />);
    expect(titles()).toEqual(REFERENCE.map((s) => s.title));
    const links = contentsBeside();
    expect(links.map((a) => a.textContent)).toEqual(['Guides', ...REFERENCE.map((s) => s.title)]);
    for (const link of links) {
      expect(document.getElementById(link.getAttribute('href')!.slice(1)), link.textContent!).not.toBeNull();
    }
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('keeps the links people already have', () => {
    render(<DocsPage />);
    const old =
      'welcome first-5-minutes glossary getting-started blade-styles effects ignition shortcuts parameters power-draw code-export flashing scene-themes hardware user-presets font-library saber-profiles audio-mixer accessibility workbench-layout visualization-stack fullscreen-preview settings global-pause undo-redo troubleshooting installing feedback';
    for (const id of old.split(' ')) expect(document.getElementById(id), id).not.toBeNull();
  });

  it('filters while you type, and comes back when the box is empty', async () => {
    render(<DocsPage />);
    search('seismic');
    await waitFor(() => expect(titles()).toEqual(['Ignition and retraction']));
    expect(screen.getByRole('status').textContent).toBe('1 result');
    search('');
    await waitFor(() => expect(titles()).toHaveLength(REFERENCE.length));
  });

  it('folds long lists, opens the one a link leads to, and folds nothing a search finds', async () => {
    const arrived = new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
    window.location.hash = 'pace';
    render(<DocsPage />);
    // It comes a moment later, and would clear the search below.
    await act(async () => { await arrived; });
    const fold = (id: string) => document.getElementById(id)!.closest('details');
    expect(fold('pace')!.open).toBe(true);
    expect(fold('ignition-steps')!.open).toBe(false);
    expect(fold('shortcuts')).toBeNull();
    // Everything is in the page, so the browser's own search finds it.
    expect(fold('ignition-steps')!.querySelectorAll('li').length).toBeGreaterThan(5);
    search('seismic');
    await waitFor(() => expect(titles()).toEqual(['Ignition and retraction']));
    expect(document.querySelectorAll('section details')).toHaveLength(0);
    expect(contentsBeside().map((a) => a.textContent)).toEqual(['Ignition and retraction']);
  });

  it('says when nothing matches', async () => {
    render(<DocsPage />);
    search('zzzz');
    await screen.findByText(/Nothing matches “zzzz”/);
    fireEvent.click(screen.getByRole('button', { name: 'Clear the search' }));
    await waitFor(() => expect(titles()).toHaveLength(REFERENCE.length));
  });

  it('opens a linked section that the search had hidden', async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = function () {
      scrolled(this.id);
    };
    render(<DocsPage />);
    search('seismic');
    await waitFor(() => expect(document.getElementById('undo-redo')).toBeNull());
    act(() => {
      window.location.hash = 'undo-redo';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await waitFor(() => expect(scrolled).toHaveBeenCalledWith('undo-redo'));
    expect(screen.getByRole<HTMLInputElement>('searchbox').value).toBe('');
  });
});

describe('search', () => {
  const names = (query: string) =>
    searchReference(REFERENCE, query).sections.flatMap((s) => s.parts.flatMap((p) => p.items?.map((i) => i.name) ?? []));

  it('needs every word, in any order, and also looks in the titles', () => {
    expect(names('ignition wave')).toContain('Pulse Wave');
    expect(names('wave ignition')).not.toContain('Spark');
  });
  it('ignores capitals and accents', () => {
    expect(names('MOIRE')).toContain('Moiré');
  });
  it('keeps everything for an empty search', () => {
    expect(searchReference(REFERENCE, '  ').sections).toEqual(REFERENCE);
  });
});

describe('what the reference says', () => {
  const code = (change: Partial<BladeConfig>) => generateStyleCode({ ...DEFAULT_CONFIG, ...change });

  it('has every style, effect, ignition and retraction', () => {
    expect(STYLE_COUNT).toBe(57);
    expect(REFERENCE.find((s) => s.id === 'effects')!.parts[0]!.items).toHaveLength(8);
    for (const effect of LOOK_EFFECTS) {
      const label = effect === 'swing' ? 'Swing' : COMBAT_EFFECTS.find((e) => e.id === effect)!.label;
      const shown = itemsOf('effects', `${label} looks`);
      expect(shown.map((i) => i.name), effect).toEqual(EFFECT_LOOKS[effect].map((look) => look.label));
    }
    expect(itemsOf('ignition', 'Ignitions')).toHaveLength(IGNITION_STYLES.length);
    expect(itemsOf('ignition', 'Retractions')).toHaveLength(RETRACTION_STYLES.length);
    expect(itemsOf('ignition', 'Pace').map((i) => i.name)).toEqual(PACES.map((p) => p.label));
  });

  it('is right about which sliders are exported', () => {
    const styles = ['stable', 'fire', 'moire', 'vortex', 'gradient'];
    const changes = (key: string, a: unknown, b: unknown) =>
      styles.some((style) => code({ style, [key]: a }) !== code({ style, [key]: b }));
    const red = { r: 255, g: 0, b: 0 };
    expect(changes('shimmer', 0, 1)).toBe(true);
    for (const key of ['motionSwingBrighten', 'spatialWaveFrequency', 'spatialWaveSpeed']) {
      expect(changes(key, 1, 20), key).toBe(true);
    }
    expect(changes('motionSwingColorShift', undefined, red)).toBe(true);
    for (const key of ['noiseIntensity', 'colorBrightnessWave', 'colorHueShiftSpeed', 'emitterFlare', 'motionTwistResponse', 'motionAngleInfluence']) {
      expect(changes(key, 0, 90), key).toBe(true);
    }
    expect(changes('tipColor', undefined, red)).toBe(true);
  });

  it('is right about which style sliders are exported', () => {
    const dead = Object.entries(STYLE_PARAMS).flatMap(([style, params]) =>
      params.filter((p) => code({ style, [p.key]: p.min }) === code({ style, [p.key]: p.max })).map((p) => `${style} ${p.key}`),
    );
    expect(dead).toEqual([]);
  });

  it('uses no em dashes', () => {
    expect(everything).not.toContain('—');
  });
});

describe('links to the docs', () => {
  const read = (file: string) => readFileSync(file, 'utf8');
  const filesIn = (dir: string) =>
    readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(dir, f));

  /** Every id on each page of the docs. */
  function headings(): Map<string, Set<string>> {
    const pages: Array<[string, () => JSX.Element]> = [
      ['/docs', DocsPage],
      ...GUIDES.map((g): [string, () => JSX.Element] => [`/docs/${g.slug}`, GUIDE_PAGES[g.slug]]),
    ];
    return new Map(pages.map(([route, Page]) => {
      const { container } = render(<Page />);
      const ids = new Set([...container.querySelectorAll('[id]')].map((e) => e.id));
      cleanup();
      return [route, ids];
    }));
  }

  it('all lead to a page and heading that exist', () => {
    const ids = headings();
    const links = ['app', 'components', 'lib', 'hooks'].flatMap((dir) => filesIn(join(web, dir))).flatMap((file) => {
      const own = /app(\/docs\/[\w-]+)\/page\.tsx$/.exec(file)?.[1];
      const code = read(file);
      return [
        ...[...code.matchAll(/['"`](\/docs(?:[/#][\w/#-]*)?)['"`]/g)].map((m) => [file, m[1]!]),
        // A guide's links to its own headings.
        ...(own && ids.has(own) ? [...code.matchAll(/href="(#[\w-]+)"/g)].map((m) => [file, own + m[1]!]) : []),
      ];
    });
    for (const { parts } of REFERENCE) {
      for (const { href } of parts.flatMap((p) => p.links ?? [])) links.push(['the reference', href.startsWith('#') ? `/docs${href}` : href]);
    }
    expect(links.length).toBeGreaterThan(30);
    const broken = links.filter(([, link]) => {
      if (!link!.startsWith('/docs')) return false;
      const [path, heading] = link!.split('#');
      const route = path!.replace(/\/$/, '');
      if (!ids.has(route)) return heading || !existsSync(join(web, 'app', route, 'page.tsx'));
      return Boolean(heading) && !ids.get(route)!.has(heading!);
    });
    expect(broken).toEqual([]);
  });

  it('take every page of Advanced to its own part of a guide', () => {
    const ids = headings();
    for (const [page, { guide }] of Object.entries(SECTION_HELP)) {
      const [route, heading] = guide.split('#');
      expect(heading, page).toBeTruthy();
      expect(ids.get(route!)?.has(heading!), `${page}: ${guide}`).toBe(true);
    }
  });

  it('in the guides on GitHub lead to files that exist', () => {
    const folder = join(web, '../../docs/user-guide');
    const broken = readdirSync(folder, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.md')).flatMap((f) =>
      [...read(join(folder, f)).matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)[^)]*\)/g)]
        .filter((m) => !existsSync(join(folder, dirname(f), m[1]!))).map((m) => `${f}: ${m[1]}`));
    expect(broken).toEqual([]);
  });

  it('puts the guides in the sitemap', () => {
    const sitemap = read(join(web, 'public/sitemap.xml'));
    for (const route of guideRoutes) expect(sitemap).toContain(`/KyberStation${route}</loc>`);
  });
});

describe.each(GUIDES.map((g) => g.slug))('the guide %s', (slug) => {
  const text = (s: string) => s.replace(/&amp;/g, '&').replace(/’|\\'/g, "'").replace(/\{' '\}/g, ' ').replace(/\s+/g, ' ');

  it('lists its own parts, in order', () => {
    const Page = GUIDE_PAGES[slug];
    render(<Page />);
    const listed = contentsBeside().map((a) => `${a.getAttribute('href')} ${a.textContent}`);
    const parts = [...document.querySelectorAll('main section[id]')].map((part) => `#${part.id} ${part.querySelector('h2')?.textContent}`);
    expect(parts.length).toBeGreaterThan(2);
    expect(listed).toEqual(parts);
  });

  it('has its pictures, in the size it says and with a description', () => {
    const Page = GUIDE_PAGES[slug];
    const { container } = render(<Page />);
    for (const img of container.querySelectorAll('main img')) {
      const src = img.getAttribute('src')!;
      const file = join(web, 'public', src.slice(src.indexOf('/guides/')));
      expect(existsSync(file), src).toBe(true);
      expect(webpSize(readFileSync(file)), src).toEqual([Number(img.getAttribute('width')), Number(img.getAttribute('height'))]);
      expect(img.getAttribute('alt')!.length, src).toBeGreaterThan(20);
    }
  });

  it('uses the names that are on the screen', () => {
    const packages = ['codegen', 'engine', 'hardware-profiles', 'presets', 'sound'].map((p) => join(web, '../../packages', p, 'src'));
    const app = [join(web, 'components'), join(web, 'lib'), join(web, 'app/editor'), ...packages]
      .flatMap((dir) => readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f)).map((f) => join(dir, f)))
      .filter((file) => !/components\/(guides|docs|marketing|landing)\//.test(file))
      .map((file) => text(readFileSync(file, 'utf8'))).join('\n');
    const page = text(readFileSync(join(web, `app/docs/${slug}/page.tsx`), 'utf8'));
    // Bold text that ends a sentence starts a paragraph. The rest names something in the app.
    const names = [...page.matchAll(/<strong>([^<{]+)<\/strong>/g)].map((m) => m[1]!.trim())
      .filter((name) => !/[.:?!]$/.test(name))
      .flatMap((name) => (app.includes(name) ? [] : name.split(/, | and /)));
    expect(names.filter((name) => !app.includes(name))).toEqual([]);
  });
});

/** Width and height from the header of a WebP file. */
function webpSize(file: Buffer): [number, number] {
  const kind = file.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1];
  if (kind === 'VP8L') {
    const bits = file.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
  }
  return [file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff];
}
