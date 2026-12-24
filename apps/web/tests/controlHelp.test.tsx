// @vitest-environment jsdom
//
// Every control in the app has a name, and every one whose name doesn't say it
// all has help. A new control without help fails here: give it a `HelpTooltip`,
// a hint beside it (`aria-describedby`) or a `title`. If its name really says
// everything, add it to SELF_EVIDENT.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { EFFECT_LOOKS, REACTION_TRIGGERS, generateStyleCode, type LookSlider } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useBladeControls', () => ({
  useBladeControls: () => ({ engineRef: { current: null }, toggle: vi.fn(), trigger: vi.fn(), release: vi.fn(), replayIgnition: vi.fn() }),
}));
// There is no database in jsdom.
vi.mock('@/lib/fontDB', async (original) => ({
  ...(await original<object>()),
  getAllUserPresets: async () => [],
  getLastUsedFontName: async () => null,
  loadLibraryFonts: async () => [],
  loadLibraryHandle: async () => null,
}));
vi.mock('@/components/simple/SimpleStage', () => ({ SimpleStage: () => null }));
vi.mock('@/components/simple/LookThumb', () => ({ LookThumb: () => null }));

import { BLADE_STYLES, INTERACTIVE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { MainContent } from '@/components/layout/MainContent';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import { TitleHints } from '@/components/shared/TitleHints';
import { placeBubble } from '@/components/shared/HelpBubble';
import { SimpleEditor } from '@/components/simple/SimpleEditor';
import { AMOUNT_HELP, STARTERS, newLayer, newReaction } from '@/lib/composition';
import { isLookExplained } from '@/lib/lookHelp';
import { PHASE_SETS, withPhaseSet } from '@/lib/phases';
import { PARAM_GROUPS } from '@/lib/quickSliders';
import { SECTION_HELP } from '@/lib/sectionHelp';
import { SLIDER_HELP, whatItNeeds, type SliderKey } from '@/lib/sliderHelp';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useUIStore, type SectionId } from '@/stores/uiStore';

/** Names that need no explanation, by page. */
const SELF_EVIDENT: Partial<Record<SectionId | 'simple', readonly string[]>> = {
  'blade-style': ['Filter blade styles'],
  audio: ['Filter sound fonts'],
};

/** Controls you set to something. Buttons say what they do, so they only need a name. */
const SETTINGS = ['slider', 'spinbutton', 'combobox', 'checkbox', 'switch', 'textbox'] as const;
const PRESSABLE = ['button', 'tab', 'radio', 'option', 'link'] as const;

const squeeze = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();
const nameOf = (el: Element) =>
  squeeze(el.getAttribute('aria-label') ?? (el as HTMLInputElement).labels?.[0]?.textContent ?? el.textContent);

/** The words that explain a control, wherever they are. */
function helpOf(el: Element, page: Element): string {
  const said = (el.getAttribute('aria-describedby') ?? '').split(' ').map((id) => squeeze(document.getElementById(id)?.textContent)).join(' ').trim();
  if (said) return said;
  const title = el.closest('[title]') ?? el.closest('label')?.querySelector('[title]');
  if (title && page.contains(title)) return title.getAttribute('title')!;
  // The "?" that belongs to a control sits in the same row or the row above.
  for (let near = el.parentElement, steps = 0; near && near !== page && steps < 3; near = near.parentElement, steps++) {
    const help = near.querySelector('button[aria-label^="Help: "]');
    if (help) return squeeze(document.getElementById(help.getAttribute('aria-describedby')!)?.textContent);
  }
  // Some labels carry their own explanation in a second line.
  const lines = [...(el.closest('label')?.querySelectorAll('span, p') ?? [])].map((line) => squeeze(line.textContent));
  return lines.length > 1 && lines.some((line) => line.split(' ').length >= 4) ? lines.join(' ') : '';
}

function missingHelp(page: HTMLElement, clear: readonly string[] = []): string[] {
  const missing: string[] = [];
  for (const role of [...SETTINGS, ...PRESSABLE]) {
    const named = new Set(within(page).queryAllByRole(role, { name: /\S/ }));
    for (const el of within(page).queryAllByRole(role)) {
      if (!named.has(el)) missing.push(`${role} without a name: ${el.outerHTML.slice(0, 120)}`);
      else if ((SETTINGS as readonly string[]).includes(role) && !clear.includes(nameOf(el)) && !helpOf(el, page)) {
        missing.push(`${role} without help: ${nameOf(el)}`);
      }
    }
  }
  return missing;
}

/** A design that uses every kind of layer, reaction, route and phase, so their controls show. */
function fullDesign(): BladeConfig {
  const base = withPhaseSet(DEFAULT_CONFIG, PHASE_SETS.find((s) => s.by === 'clashes')!);
  return {
    ...base,
    layers: [newLayer('color'), { ...newLayer('style'), moves: 'run' }],
    reactions: STARTERS.flatMap((s) => s.reactions).slice(0, 8).map(newReaction),
    modulation: {
      version: 1,
      bindings: [{ id: 'a', source: 'swing', expression: null, target: 'shimmer', combinator: 'add', amount: 0.5 }],
    },
  } as BladeConfig;
}

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as never;
  Element.prototype.scrollIntoView = () => {};
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', (media: string) => ({ matches: false, media, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
});
beforeEach(() => {
  localStorage.clear();
  useBladeStore.setState(useBladeStore.getInitialState(), true);
  useUIStore.setState(useUIStore.getInitialState(), true);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('controls', () => {
  it.each(Object.keys(SECTION_HELP) as SectionId[])('on %s have a name and help', async (section) => {
    useBladeStore.setState({ config: fullDesign() });
    useUIStore.setState({ activeSection: section });
    render(<MainContent triggerEffect={() => {}} releaseEffect={() => {}} />);
    const page = screen.getByRole('main');
    await waitFor(() => {
      expect(page.querySelectorAll('button, input').length).toBeGreaterThan(3);
      expect(page.querySelector('[aria-busy="true"]')).toBeNull();
    }, { timeout: 10_000 });

    const missing = new Set(missingHelp(page, SELF_EVIDENT[section]));
    // Open what is folded, one thing at a time: opening one may close another.
    for (const button of within(page).queryAllByRole('button', { expanded: false })) {
      if (!button.isConnected) continue;
      await act(async () => void fireEvent.click(button));
      for (const m of missingHelp(page, SELF_EVIDENT[section])) missing.add(m);
    }
    expect([...missing]).toEqual([]);
  }, 60_000);

  it('in Simple have a name', () => {
    render(<SimpleEditor audio={{ muted: true, toggleMute: vi.fn() } as never} />);
    const page = document.body;
    const missing = new Set<string>();
    for (const tab of screen.getAllByRole('tab')) {
      fireEvent.click(tab);
      for (const m of missingHelp(page)) missing.add(m);
    }
    expect([...missing]).toEqual([]);
  });
});

// Every style with every slider, against the exported code.
describe('what the help says', () => {
  const styles = [...BLADE_STYLES, ...INTERACTIVE_STYLES].map((s) => s.id);
  const params = PARAM_GROUPS.flatMap((g) => g.params);
  const valuesOf = (key: SliderKey): unknown[] => {
    const p = params.find((param) => param.key === key);
    if (!p) return [0, 0.25, 0.9];
    if (p.type === 'color') return [undefined, { r: 255, g: 0, b: 0 }, { r: 0, g: 255, b: 0 }];
    if (p.type === 'select') return p.options.map((o) => (o as { value: unknown }).value);
    return [p.min, (p.min + p.max) / 2, p.max];
  };
  const reaches = (config: BladeConfig, key: SliderKey) =>
    new Set(valuesOf(key).map((value) => generateStyleCode({ ...config, [key]: value } as never))).size > 1;

  const everythingOn = {
    noiseIntensity: 50, motionSwingBrighten: 50, colorBrightnessWave: 50, colorFlickerRate: 50, emitterFlare: 50,
    tipColor: { r: 255, g: 0, b: 0 }, blendSecondaryStyle: 'fire', blendSecondaryAmount: 50, spatialSpread: 50,
  };

  it.each([['at rest', {}], ['with everything on', everythingOn]])('is right about when a slider does nothing, %s', (_, change) => {
    const wrong = styles.flatMap((style) =>
      (Object.keys(SLIDER_HELP) as SliderKey[]).flatMap((key) => {
        const config = { ...DEFAULT_CONFIG, ...change, style } as BladeConfig;
        const works = whatItNeeds(config as never, key) === null;
        return works === reaches(config, key) ? [] : [`${style} ${key}: says it ${works ? 'works' : 'does nothing'}`];
      }),
    );
    expect(wrong).toEqual([]);
  }, 60_000);

  it('is right that a route brings Shimmer to every style', () => {
    const modulation = {
      version: 1,
      bindings: [{ id: 'a', source: 'swing', expression: null, target: 'shimmer', combinator: 'add', amount: 0.6 }],
    };
    const without = styles.filter((style) => {
      const config = { ...DEFAULT_CONFIG, style };
      return generateStyleCode({ ...config, modulation } as never) === generateStyleCode(config as never);
    });
    expect(without).toEqual([]);
  });

  it('covers the slider of every trigger', () => {
    const unexplained = REACTION_TRIGGERS.filter((t) => t.amount && !(t.id in AMOUNT_HELP)).map((t) => t.id);
    expect(unexplained).toEqual([]);
  });

  it('covers every slider of an effect look', () => {
    const sliders = Object.values(EFFECT_LOOKS).flatMap((looks) => looks.flatMap((look) => (look as { sliders?: readonly LookSlider[] }).sliders ?? []));
    expect(sliders.length).toBeGreaterThan(20);
    expect(sliders.filter((s) => !isLookExplained(s)).map((s) => s.label)).toEqual([]);
  });
});

describe('the "?" beside a control', () => {
  const bubble = () => document.querySelector('[role="tooltip"]');
  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
  const point = (el: Element, type: string, pointerType = 'mouse') =>
    act(() => void fireEvent(el, Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true }), { pointerType })));
  const show = () => {
    vi.useFakeTimers();
    render(<><HelpTooltip about="Shimmer" text="The light flickers a little." /><p>Somewhere else</p></>);
    return screen.getByRole('button', { name: 'Help: Shimmer', description: 'The light flickers a little.' });
  };

  it('opens on a tap or click, and closes on Escape or a press elsewhere', async () => {
    const help = show();
    fireEvent.click(help);
    expect(bubble()?.textContent).toBe('The light flickers a little.');
    fireEvent.keyDown(help, { key: 'Escape' });
    expect(bubble()).toBeNull();
    fireEvent.click(help);
    point(screen.getByText('Somewhere else'), 'pointerdown');
    expect(bubble()).toBeNull();
    fireEvent.click(help);
    fireEvent.click(help);
    expect(bubble()).toBeNull();
  });

  it('opens when the mouse rests on it, and goes when it leaves', async () => {
    const help = show();
    point(help, 'pointerover');
    await wait(100);
    expect(bubble()).toBeNull();
    await wait(400);
    expect(bubble()).not.toBeNull();
    point(help, 'pointerout');
    await wait(400);
    expect(bubble()).toBeNull();
  });

  it('opens when you tab to it', async () => {
    const help = show();
    act(() => help.focus());
    await wait(50);
    expect(bubble()).not.toBeNull();
    act(() => help.blur());
    expect(bubble()).toBeNull();
  });

  it('leaves the dialog under it open when Escape closes it', () => {
    vi.useFakeTimers();
    const onKey = vi.fn();
    render(<div onKeyDown={onKey}><HelpTooltip about="Shimmer" text="More." /></div>);
    const help = screen.getByRole('button');
    fireEvent.click(help);
    fireEvent.keyDown(help, { key: 'Escape' });
    expect(onKey).not.toHaveBeenCalled();
    fireEvent.keyDown(help, { key: 'Escape' });
    expect(onKey).toHaveBeenCalledOnce();
  });

  it('never covers what it explains, and stays on the screen', () => {
    const screenSize = { width: 375, height: 812 };
    const size = { width: 256, height: 90 };
    for (const top of [0, 30, 95, 400, 700, 790]) {
      for (const left of [0, 180, 350]) {
        const anchor = { top, left, right: left + 18, bottom: top + 18, width: 18, height: 18 };
        for (const side of ['top', 'bottom', 'left', 'right'] as const) {
          const at = placeBubble(anchor, size, side, screenSize);
          const where = `${side} of ${left}, ${top}`;
          expect(at.left >= 0 && at.left + size.width <= screenSize.width, where).toBe(true);
          expect(at.top >= 0 && at.top + size.height <= screenSize.height, where).toBe(true);
          const apart = at.top + size.height <= anchor.top || at.top >= anchor.bottom
            || at.left + size.width <= anchor.left || at.left >= anchor.right;
          expect(apart, where).toBe(true);
        }
      }
    }
  });

  it('shows the hint of a button to a finger that holds it, without pressing the button', async () => {
    vi.useFakeTimers();
    const pressed = vi.fn();
    render(<><TitleHints /><button type="button" title="Turns the blade around" onClick={pressed}>Turn</button></>);
    const button = screen.getByRole('button');
    point(button, 'pointerdown', 'touch');
    await wait(600);
    expect(bubble()?.textContent).toBe('Turns the blade around');
    point(button, 'pointerup', 'touch');
    fireEvent.click(button);
    expect(pressed).not.toHaveBeenCalled();
    // A short tap still presses it.
    point(button, 'pointerdown', 'touch');
    point(button, 'pointerup', 'touch');
    fireEvent.click(button);
    expect(pressed).toHaveBeenCalledOnce();
  });

  it('shows the hint of a button to people who tab to it', async () => {
    vi.useFakeTimers();
    render(<><TitleHints /><button type="button" title="Turns the blade around">Turn</button><button type="button" title="Close">Close</button></>);
    act(() => screen.getByText('Turn').focus());
    await wait(700);
    expect(bubble()?.textContent).toBe('Turns the blade around');
    // A hint that only repeats the name is no help.
    act(() => screen.getByText('Close').focus());
    await wait(700);
    expect(bubble()).toBeNull();
  });
});
