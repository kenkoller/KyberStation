// @vitest-environment jsdom
//
// The site is served from /KyberStation on GitHub Pages. Raw URL strings must
// carry that prefix; share links, ⌘1–⌘4 and the GIF worker all 404'd there.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fireEvent, renderHook } from '@testing-library/react';
import { editorShareUrl, isOnRoute, withBasePath } from '@/lib/basePath';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { encodeGif, setGifEncoderFactory, type GifEncoderInstance } from '@/lib/sharePack/gifEncoder';
import { useUIStore } from '@/stores/uiStore';

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/KyberStation'));
afterEach(() => {
  vi.unstubAllEnvs();
  setGifEncoderFactory(null);
  window.history.replaceState(null, '', '/');
});

describe('base path helpers', () => {
  it('prefix share links and routes, and add nothing without a base path', () => {
    expect(editorShareUrl('JED.abc')).toBe(`${window.location.origin}/KyberStation/editor?s=JED.abc`);
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '');
    expect(editorShareUrl('JED.abc')).toBe(`${window.location.origin}/editor?s=JED.abc`);
    expect(withBasePath('/x.js')).toBe('/x.js');
  });

  it('isOnRoute ignores the base path, a trailing slash and .html', () => {
    for (const p of ['/KyberStation/editor', '/KyberStation/editor/', '/KyberStation/editor.html']) {
      window.history.replaceState(null, '', p);
      expect(isOnRoute('/editor')).toBe(true);
    }
    window.history.replaceState(null, '', '/KyberStation/gallery');
    expect(isOnRoute('/editor')).toBe(false);
  });

  it('no component builds an in-site URL from window.location.origin by hand', () => {
    const root = path.resolve(__dirname, '..');
    const offenders = ['app', 'components', 'hooks', 'lib', 'stores'].flatMap((dir) =>
      readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })
        .filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'))
        .map((f) => path.join(dir, f))
        .filter((f) =>
          /location\.origin\}\/|location\.href = ['"`]\//.test(readFileSync(path.join(root, f), 'utf8')),
        ),
    );
    expect(offenders).toEqual([]);
  });
});

describe('⌘1–⌘4 under a base path', () => {
  it('⌘3 in the editor only switches section', () => {
    window.history.replaceState(null, '', '/KyberStation/editor');
    const navigate = vi.fn();
    renderHook(() => useKeyboardShortcuts({ toggle: vi.fn(), triggerEffect: vi.fn(), navigate }));
    fireEvent.keyDown(window, { key: '3', metaKey: true });
    expect(useUIStore.getState().activeSection).toBe('audio');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('⌘1 goes to the gallery through the router, which keeps the unsaved design', () => {
    window.history.replaceState(null, '', '/KyberStation/editor');
    const navigate = vi.fn();
    renderHook(() => useKeyboardShortcuts({ toggle: vi.fn(), triggerEffect: vi.fn(), navigate }));
    fireEvent.keyDown(window, { key: '1', metaKey: true });
    expect(navigate).toHaveBeenCalledExactlyOnceWith('/gallery');
  });
});

describe('GIF worker', () => {
  const canvas = {} as HTMLCanvasElement;

  it('is requested under the base path', async () => {
    let script = '';
    setGifEncoderFactory((opts) => {
      script = opts.workerScript;
      let done: (b: Blob) => void = () => {};
      return {
        addFrame() {},
        on(event: string, fn: unknown) {
          if (event === 'finished') done = fn as (b: Blob) => void;
        },
        render: () => done(new Blob(['x'])),
      } as GifEncoderInstance;
    });
    await encodeGif([canvas], { width: 1, height: 1, fps: 10 });
    expect(script).toBe('/KyberStation/gif.worker.js');
  });

  it('rejects instead of hanging when a worker fails to load', async () => {
    const worker = Object.assign(new EventTarget(), { terminate: vi.fn() }) as unknown as Worker;
    setGifEncoderFactory(
      () =>
        ({
          activeWorkers: [worker],
          addFrame() {},
          on() {},
          render: () => setTimeout(() => worker.dispatchEvent(new Event('error')), 0),
        }) as unknown as GifEncoderInstance,
    );
    await expect(encodeGif([canvas], { width: 1, height: 1, fps: 10 })).rejects.toThrow(/worker failed/);
    expect(worker.terminate).toHaveBeenCalled();
  });
});

it('links to our own pages use Link, which adds the path the site is published under', () => {
  const root = path.resolve(__dirname, '..');
  const files = ['app', 'components'].flatMap((dir) =>
    readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx')).map((f) => path.join(dir, f)));
  const plain = files.flatMap((file) =>
    [...readFileSync(path.join(root, file), 'utf8').matchAll(/<a\b[^>]*?href=\{?["'`](\/[^"'`]*)/g)].map((m) => `${file}: ${m[1]}`));
  expect(files.length).toBeGreaterThan(100);
  expect(plain).toEqual([]);
});

it('the home page is reached through HomeLink: Next asks for a file that GitHub Pages doesn’t have', () => {
  const root = path.resolve(__dirname, '..');
  const wrong = ['app', 'components'].flatMap((dir) =>
    readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.tsx') && /<(Link|SiteLink)\b[^>]*?href=\{?["']\/["']/.test(readFileSync(path.join(root, dir, f), 'utf8'))));
  expect(wrong).toEqual([]);
});

it('the menu and the footer add it too', () => {
  const marketing = (file: string) => readFileSync(path.resolve(__dirname, '../components/marketing', file), 'utf8');
  expect(marketing('SiteLink.tsx')).toMatch(/<Link\s+href=\{href\}/);
  expect(marketing('MarketingFooter.tsx')).toMatch(/href\.startsWith\('\/'\) \? \(\s*<SiteLink\s+href=\{href\}/);
  expect(marketing('MarketingMenu.tsx')).not.toMatch(/<a\b/);
});
