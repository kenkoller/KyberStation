// @vitest-environment jsdom
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EFFECT_LOOKS, generateStyleCode, LOOK_EFFECTS, PACES } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import DocsPage from '@/app/docs/page';
import { REFERENCE, STYLE_COUNT } from '@/components/docs/referenceData';
import { searchReference } from '@/components/docs/searchReference';
import { COMBAT_EFFECTS } from '@/components/editor/combat-effects';
import { STYLE_PARAMS } from '@/components/editor/blade-style/styleCatalog';
import { GUIDES } from '@/components/guides/guides';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

const web = join(__dirname, '..');
const guideRoutes = GUIDES.map((g) => `/docs/${g.slug}`);
const search = (value: string) => fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
const titles = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent);
const everything = JSON.stringify(REFERENCE);
const itemsOf = (id: string, part: string) =>
  REFERENCE.find((s) => s.id === id)!.parts.find((p) => p.title?.startsWith(part))!.items!;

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

  it('shows the whole reference, and its list of sections leads to each one', () => {
    render(<DocsPage />);
    expect(titles()).toEqual(REFERENCE.map((s) => s.title));
    for (const link of within(screen.getByRole('navigation', { name: 'In the reference' })).getAllByRole('link')) {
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
  it('all lead to a page or section that exists', () => {
    render(<DocsPage />);
    const sources = ['app', 'components', 'lib', 'hooks'].flatMap((dir) =>
      readdirSync(join(web, dir), { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.tsx?$/.test(f))
        .map((f) => join(dir, f)),
    );
    const links = sources.flatMap((file) =>
      [...readFileSync(join(web, file), 'utf8').matchAll(/['"`](\/docs(?:[/#][\w/#-]*)?)['"`]/g)].map((m) => [file, m[1]]),
    );
    expect(links.length).toBeGreaterThan(4);
    for (const [file, link] of links) {
      const [route, section] = link.split('#');
      const page = guideRoutes.includes(route) || existsSync(join(web, 'app', route, 'page.tsx')) || route === '/docs/';
      expect(page, `${file}: ${link}`).toBe(true);
      if (section && route === '/docs') expect(document.getElementById(section), `${file}: ${link}`).not.toBeNull();
    }
    for (const { parts } of REFERENCE) {
      for (const { href } of parts.flatMap((p) => p.links ?? [])) {
        if (href.startsWith('#')) expect(document.getElementById(href.slice(1)), href).not.toBeNull();
      }
    }
  });

  it('puts the guides in the sitemap', () => {
    const sitemap = readFileSync(join(web, 'public/sitemap.xml'), 'utf8');
    for (const route of guideRoutes) expect(sitemap).toContain(`/KyberStation${route}</loc>`);
  });
});
