// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BLADE_STYLES } from '../components/editor/blade-style/styleCatalog';
import { TitleHints } from '../components/shared/TitleHints';
import { about, aboutKey, IGNITION_MORE, RETRACTION_MORE, STYLE_MORE } from '../lib/about';
import { IGNITION_STYLES, RETRACTION_STYLES } from '../lib/transitionCatalogs';

describe('what each choice is like', () => {
  it.each([
    ['style', BLADE_STYLES, STYLE_MORE],
    ['ignition', IGNITION_STYLES, IGNITION_MORE],
    ['retraction', RETRACTION_STYLES, RETRACTION_MORE],
  ] as const)('says more about every %s than its short line', (kind, all, more) => {
    const short = all.filter(({ id, desc }) => {
      const found = about(aboutKey(kind, id));
      return !found || (found.text.length <= desc.length + 1 && !found.note);
    });
    expect(short.map((s) => s.id)).toEqual([]);
    expect(Object.keys(more).filter((id) => !all.some((s) => s.id === id))).toEqual([]);
  });

  it('names the second color, the sliders and the time it needs', () => {
    expect(about('style:fury')?.note).toBe('Swing it to see it. Second color: the color a hard swing heats the blade to.');
    expect(about('style:fire')?.note).toBe('Its own sliders: flame height, sparks and flame speed.');
    expect(about('ignition:fuse')?.note).toBe('Give it 1500 ms or more to see it well.');
    expect(about('ignition:twist')?.note).toBe('On the saber it is simpler: a plain wipe, like Standard.');
  });

  it('knows nothing about other things', () => {
    for (const key of [undefined, null, '', 'style:', 'style:nope', 'hilt:meridian']) expect(about(key)).toBeNull();
  });
});

describe('pointing at a choice', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });
  const mouse = (el: Element, type: string) =>
    act(() => void fireEvent(el, Object.assign(new MouseEvent(type, { bubbles: true }), { pointerType: 'mouse' })));
  const over = (el: Element) => mouse(el, 'pointerover');
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  const shown = () => document.querySelector('[role="tooltip"]')?.textContent ?? '';

  it('explains it, goes along to the next one, and leaves with the mouse', () => {
    render(<><TitleHints /><button data-about="style:fury">Fury</button><button data-about="style:storm" data-about-name="Thunder">x</button><p>Elsewhere</p></>);
    over(screen.getByText('Fury'));
    expect(shown()).toBe('');
    wait(400);
    expect(shown()).toContain('Keep swinging and it heats up from the hilt.');
    over(screen.getByText('x'));
    wait(80);
    expect(shown()).toMatch(/^Thunder/);
    over(screen.getByText('Elsewhere'));
    expect(shown()).toBe('');
  });

  it('gets out of the way when it is pressed', () => {
    render(<><TitleHints /><button data-about="ignition:gravity">Gravity</button></>);
    const button = screen.getByRole('button');
    over(button);
    wait(400);
    expect(shown()).not.toBe('');
    mouse(button, 'pointerdown');
    expect(shown()).toBe('');
  });
});
