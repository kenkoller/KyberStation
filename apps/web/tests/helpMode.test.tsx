// @vitest-environment jsdom
//
// ─── Help mode ───────────────────────────────────────────────────────
//
// Two halves: Help explains instead of doing, and everything on the screen has
// an explanation. A control named in the failure needs words: a topic in
// lib/help/topics.ts with `data-help="<id>"` on it (or on its group), a "?"
// beside it, or a hint of four words or more. If its name says everything, add
// it to SELF_EVIDENT.

import { withLook } from '@kyberstation/codegen';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReactElement } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BladeConfig } from '@kyberstation/engine';

const point = vi.hoisted(() => ({ isMobile: false, isTablet: false }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/useBreakpoint', () => ({ useBreakpoint: () => point }));
// There is no database in jsdom.
vi.mock('@/lib/fontDB', async (original) => ({
  ...(await original<object>()),
  getAllUserPresets: async () => [],
  getLastUsedFontName: async () => null,
  loadLibraryFonts: async () => [],
  loadLibraryHandle: async () => null,
  // There is a copy to go back to.
  lastSaberBackup: async () => 1,
}));
vi.mock('@/components/simple/SimpleStage', () => ({ SimpleStage: () => null }));
vi.mock('@/components/simple/LookThumb', () => ({ LookThumb: () => null }));

import { AppShell } from '@/components/layout/AppShell';
import { MainContent } from '@/components/layout/MainContent';
import { SettingsModal } from '@/components/layout/SettingsModal';
import { HelpMode } from '@/components/shared/HelpMode';
import { HelpSwitch } from '@/components/shared/HelpSwitch';
import { SaberWizard, ShareDialog, SoundFontDialog, ThemeDialog } from '@/components/shared/lazyParts';
import { HelpHint } from '@/components/simple/HelpHint';
import { SaveDialog } from '@/components/simple/SaveDialog';
import { STARTERS, newLayer, newReaction } from '@/lib/composition';
import { CONTROL, explain, nameOf } from '@/lib/help/explain';
import { PutOnSaber } from '@/components/install/PutOnSaber';
import { useInstallStore } from '@/stores/installStore';
import { helpTopic, topicIdsByName, TOPIC_IDS } from '@/lib/help/topics';
import { PHASE_SETS, withPhaseSet } from '@/lib/phases';
import { SECTION_HELP } from '@/lib/sectionHelp';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useEditorLevelStore, type EditorLevel } from '@/stores/editorLevelStore';
import { freeSpot } from '@/hooks/useFreeSpot';
import { useHelpStore } from '@/stores/helpStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore, type SectionId } from '@/stores/uiStore';

const SELF_EVIDENT = [
  'Back', 'Cancel', 'Close', 'Close board picker', 'Close menu', 'Close settings', 'Close wizard', 'Continue →', 'Done',
  'Hide this hint', 'Not now', 'Save', 'Show more', 'Skip for now',
];

const ROOT = join(__dirname, '..');
const none = () => {};

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
  Element.prototype.scrollIntoView = none;
  // jsdom has none, and Help asks whether it was a mouse.
  vi.stubGlobal('PointerEvent', class extends MouseEvent {
    readonly pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerType = init.pointerType ?? '';
    }
  });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: false, media, addEventListener: none, removeEventListener: none, addListener: none, removeListener: none,
  }));
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  Object.assign(point, { isMobile: false, isTablet: false });
  useHelpStore.setState({ on: false, hinted: false });
});
afterEach(cleanup);

// ─── Everything has words ────────────────────────────────────────────

const byPhase = withPhaseSet(DEFAULT_CONFIG, PHASE_SETS.find((s) => s.by === 'clashes')!);
/** One of everything a design can have, so the rows of every page are there. */
const FULL = {
  ...byPhase,
  layers: [newLayer('color'), newLayer('style')],
  reactions: STARTERS.flatMap((s) => s.reactions).slice(0, 8).map(newReaction),
  modulation: {
    version: 1,
    bindings: [{ id: 'a', source: 'swing', expression: null, target: 'shimmer', combinator: 'add', amount: 0.5 }],
  },
} as BladeConfig;

const pause = (ms: number) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));

/** Pages and dialogs load on demand: wait until they are all there. */
async function settle() {
  const loading = () => screen.queryAllByRole('status').some((el) => el.textContent?.startsWith('Loading'));
  do await pause(150);
  while (loading());
}

const seen = new Set<string>();

function withoutWords(): string[] {
  for (const el of document.body.querySelectorAll('[data-help]')) seen.add(el.getAttribute('data-help')!);
  return [...document.body.querySelectorAll(CONTROL)]
    .filter((el) => !el.closest('[hidden]') && !explain(el) && !SELF_EVIDENT.includes(nameOf(el)))
    .map((el) => `${el.tagName.toLowerCase()} "${nameOf(el)}"`);
}

/** Also opens what is folded, one thing at a time: opening one may close another. */
async function everythingWithoutWords(): Promise<string[]> {
  await settle();
  const missing = new Set(withoutWords());
  for (const button of document.body.querySelectorAll('[aria-expanded="false"]')) {
    if (!button.isConnected) continue;
    await act(async () => void fireEvent.click(button));
    for (const m of withoutWords()) missing.add(m);
  }
  return [...missing];
}

describe('everything has an explanation', () => {
  it.each(Object.keys(SECTION_HELP) as SectionId[])('page %s', async (section) => {
    useBladeStore.setState({ config: FULL });
    useUIStore.setState({ activeSection: section });
    render(<MainContent triggerEffect={none} releaseEffect={none} />);
    expect(await everythingWithoutWords()).toEqual([]);
  }, 60_000);

  it.each(['staff', 'crossguard'] as const)('Hardware for a %s with a crystal', async (shape) => {
    const { createProfile, updateProfile, switchProfile } = useSaberProfileStore.getState();
    const { id } = createProfile('Mine');
    updateProfile(id, { layout: { shape, otherLeds: 20 }, crystal: { leds: 4 } });
    switchProfile(id);
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, crystal: { look: 'breathe', always: true }, otherBlades: { delayMs: 200 } } });
    useUIStore.setState({ activeSection: 'hardware' });
    render(<MainContent triggerEffect={none} releaseEffect={none} />);
    await settle();
    // The wires are folded away, and can still be opened.
    for (const folded of document.body.querySelectorAll('details')) folded.open = true;
    expect(screen.getAllByText('Wires on the board')).toHaveLength(2);
    expect(await everythingWithoutWords()).toEqual([]);
  }, 60_000);

  it('the bar for a blade of a crossguard, and what it opens', async () => {
    const { createProfile, updateProfile, switchProfile } = useSaberProfileStore.getState();
    const { id } = createProfile('Mine');
    updateProfile(id, { layout: { shape: 'crossguard', otherLeds: 20 } });
    switchProfile(id);
    useBladeStore.setState({ config: withLook(DEFAULT_CONFIG, 1, 2, { ...DEFAULT_CONFIG, style: 'fire' }) });
    useUIStore.setState({ activeSection: 'blade-style' });
    render(<MainContent triggerEffect={none} releaseEffect={none} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Side blade 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Look of this blade' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pick another look' }));
    await screen.findByRole('listbox', { name: 'Looks' });
    expect(screen.getByRole('button', { name: 'Swap with side blade 2' })).toBeTruthy();
    expect(await everythingWithoutWords()).toEqual([]);
  }, 60_000);

  it.each([
    ['desktop', false, false],
    ['tablet', false, true],
    ['phone', true, false],
  ])('Advanced on a %s', async (_, isMobile, isTablet) => {
    Object.assign(point, { isMobile, isTablet });
    useBladeStore.setState({ config: FULL });
    useEditorLevelStore.setState({ level: 'advanced' });
    useUIStore.setState({ showPixelPanel: true, showGraphs: true });
    render(<AppShell />);
    await settle();
    expect(document.body.querySelectorAll(CONTROL).length).toBeGreaterThan(25);
    expect(await everythingWithoutWords()).toEqual([]);
  }, 60_000);

  it('all states at once', async () => {
    useBladeStore.setState({ config: FULL });
    useEditorLevelStore.setState({ level: 'advanced' });
    useUIStore.setState({ showStateGrid: true });
    render(<AppShell />);
    await settle();
    expect(screen.getAllByRole('button', { name: /^Play ".*" on the blade$/ }).length).toBeGreaterThan(5);
    expect(withoutWords()).toEqual([]);
    useUIStore.setState({ showStateGrid: false });
  }, 60_000);

  it('Simple', async () => {
    useBladeStore.setState({ config: DEFAULT_CONFIG });
    useEditorLevelStore.setState({ level: 'simple' });
    render(<AppShell />);
    await settle();
    const tabs = [...document.body.querySelectorAll('[role="tab"]')];
    expect(tabs).toHaveLength(5);
    for (const tab of tabs) {
      await act(async () => void fireEvent.click(tab));
      expect([tab.textContent, await everythingWithoutWords()]).toEqual([tab.textContent, []]);
    }
  }, 60_000);

  it('the gallery inside Simple', async () => {
    useBladeStore.setState({ config: DEFAULT_CONFIG });
    useEditorLevelStore.setState({ level: 'simple' });
    render(<AppShell />);
    await settle();
    await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Browse all blades' })));
    await settle();
    expect(screen.getByLabelText('Search the gallery')).toBeTruthy();
    expect(withoutWords()).toEqual([]);
  }, 60_000);

  it.each<[string, ReactElement]>([
    ['share', <ShareDialog key="s" onClose={none} />],
    ['sound font', <SoundFontDialog key="f" onClose={none} />],
    ['theme', <ThemeDialog key="t" onClose={none} />],
    ['wizard', <SaberWizard key="w" open onClose={none} />],
    ['save', <SaveDialog key="v" onClose={none} />],
    ['settings', <SettingsModal key="e" isOpen onClose={none} />],
  ])('dialog %s', async (_, dialog) => {
    render(dialog);
    expect(await everythingWithoutWords()).toEqual([]);
  }, 60_000);

  it('putting it on the saber, from the cable to the end', async () => {
    // A browser that can talk to sabers.
    Object.assign(navigator, { serial: {}, usb: {} });
    const facts = { software: 'v7.12', installed: null, sounds: ['Rey'], common: false, cable: true };
    const trouble = { title: 'No', text: 'It went wrong.', lines: ['error'] };
    const states: Partial<ReturnType<typeof useInstallStore.getState>>[] = [
      { state: { at: 'idle' }, saber: null },
      { state: { at: 'trouble', trouble, dark: false }, saber: { mode: 'on', facts } },
      { state: { at: 'working', steps: ['build', 'write', 'check'], step: 'write', part: 0.5 } },
      { state: { at: 'choose' } },
      { state: { at: 'eject' } },
      { state: { at: 'card' } },
      { state: { at: 'power' } },
      { state: { at: 'done', what: 'installed', unsent: 'lost' } },
    ];
    const spokenName = { recording: 'a', folder: 'KNameaaaa', seconds: 1, says: 'Rey' };
    useInstallStore.setState({ ...states[0], look: async () => {} });
    render(<PutOnSaber designs={[{ presetName: 'Rey', fontName: 'Rey', config: DEFAULT_CONFIG, spokenName }]} onUse={none} />);
    for (const state of states) {
      act(() => useInstallStore.setState(state));
      expect(await everythingWithoutWords()).toEqual([]);
    }
    delete (navigator as { serial?: object }).serial;
    delete (navigator as { usb?: object }).usb;
  });

  it('every topic is used somewhere', () => {
    const code = ['components', 'lib', 'app'].flatMap((dir) =>
      readdirSync(join(ROOT, dir), { recursive: true, encoding: 'utf8' })
        .filter((file) => /\.tsx?$/.test(file) && !file.endsWith('topics.ts'))
        .map((file) => readFileSync(join(ROOT, dir, file), 'utf8')),
    ).join('\n');
    const unused = TOPIC_IDS.filter(
      (id) => !seen.has(id) && !new RegExp(`['"\`]${id}['"\`]`).test(code) && !topicIdsByName().includes(id),
    );
    expect(unused).toEqual([]);
  });

  it('every topic named on the screen exists, in plain words', () => {
    expect([...seen].filter((id) => !helpTopic(id))).toEqual([]);
    for (const id of TOPIC_IDS) {
      const { text } = helpTopic(id)!;
      expect(text, id).toMatch(/[.!?]$/);
      expect(text, id).not.toMatch(/—|\bsimply\b|\bjust\b|\beasily\b/i);
    }
  });
});

// ─── What Help does ──────────────────────────────────────────────────

/** A whole press of the mouse, as a browser sends it. */
function press(el: Element) {
  fireEvent.pointerDown(el, { pointerType: 'mouse' });
  fireEvent.mouseDown(el);
  fireEvent.pointerUp(el, { pointerType: 'mouse' });
  fireEvent.mouseUp(el);
  fireEvent.click(el, { detail: 1 });
}

const bubble = () => screen.queryByRole('tooltip', { hidden: true })?.textContent ?? null;

describe('Help mode', () => {
  const used = vi.fn();
  function stage() {
    used.mockClear();
    return render(
      <>
        <HelpSwitch />
        <button type="button" data-help="clash" onClick={used} onPointerDown={used}>Clash</button>
        <button type="button" title="Makes the blade a little brighter" onClick={used}>Brighter</button>
        <button type="button" onClick={used}>Close</button>
        <HelpMode />
      </>,
    );
  }
  const get = (name: string) => screen.getByRole('button', { name });

  it('is off until asked for, and then things work as always', () => {
    stage();
    press(get('Clash'));
    expect(used).toHaveBeenCalledTimes(2);
    expect(bubble()).toBeNull();
  });

  it('a press explains, and a second one uses it', () => {
    stage();
    press(get('Help'));
    press(get('Clash'));
    expect(used).not.toHaveBeenCalled();
    expect(bubble()).toContain(helpTopic('clash')!.text);
    expect(bubble()).toContain('Press it again to use it');
    press(get('Clash'));
    expect(used).toHaveBeenCalledTimes(2);
  });

  it('another thing is explained first too', () => {
    stage();
    press(get('Help'));
    press(get('Clash'));
    press(get('Brighter'));
    expect(used).not.toHaveBeenCalled();
    expect(bubble()).toContain('Makes the blade a little brighter');
  });

  it('works with the Enter key', () => {
    stage();
    press(get('Help'));
    // Enter sends a click alone.
    fireEvent.click(get('Brighter'), { detail: 0 });
    expect(used).not.toHaveBeenCalled();
    expect(bubble()).toContain('Makes the blade a little brighter');
    fireEvent.click(get('Brighter'), { detail: 0 });
    expect(used).toHaveBeenCalledTimes(1);
  });

  it('leaves alone what has no words, such as Close', () => {
    stage();
    press(get('Help'));
    press(get('Close'));
    expect(used).toHaveBeenCalledTimes(1);
  });

  it('a finger on a slider reads it and does not move it', () => {
    render(<><input type="range" aria-label="Shimmer" data-help="shimmer" /><HelpMode /></>);
    act(() => useHelpStore.getState().setOn(true));
    const slider = screen.getByRole('slider');
    fireEvent.pointerDown(slider, { pointerType: 'touch' });
    expect(fireEvent.touchStart(slider)).toBe(false);
    expect(bubble()).toContain(helpTopic('shimmer')!.text);
    fireEvent.pointerDown(slider, { pointerType: 'touch' });
    expect(fireEvent.touchStart(slider)).toBe(true);
  });

  it('pointing at something is enough, and the browser hint stays away meanwhile', async () => {
    stage();
    press(get('Help'));
    fireEvent.pointerOver(get('Brighter'), { pointerType: 'mouse' });
    await pause(300);
    expect(bubble()).toContain('Makes the blade a little brighter');
    expect(get('Brighter').hasAttribute('title')).toBe(false);
    fireEvent.pointerOver(get('Close'), { pointerType: 'mouse' });
    await pause(300);
    expect(bubble()).toBeNull();
    expect(get('Brighter').getAttribute('title')).toBe('Makes the blade a little brighter');
  });

  it('Escape leaves Help and nothing else', () => {
    const closeDialog = vi.fn();
    window.addEventListener('keydown', closeDialog);
    stage();
    press(get('Help'));
    fireEvent.keyDown(get('Clash'), { key: 'Escape', code: 'Escape' });
    expect(useHelpStore.getState().on).toBe(false);
    expect(closeDialog).not.toHaveBeenCalled();
    window.removeEventListener('keydown', closeDialog);
  });

  it('H turns it on and off, but not while typing', () => {
    stage();
    fireEvent.keyDown(document.body, { code: 'KeyH', key: 'h' });
    expect(get('Help').getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(document.body, { code: 'KeyH', key: 'h' });
    expect(get('Help').getAttribute('aria-pressed')).toBe('false');
    render(<input aria-label="Name" />);
    fireEvent.keyDown(screen.getByLabelText('Name'), { code: 'KeyH', key: 'h' });
    expect(useHelpStore.getState().on).toBe(false);
  });

  it('is off again after a reload', async () => {
    useHelpStore.getState().setOn(true);
    vi.resetModules();
    const { useHelpStore: afterReload } = await import('@/stores/helpStore');
    expect(afterReload.getState().on).toBe(false);
    expect(afterReload.getState().hinted).toBe(true);
  });

  it('its bar covers no button of an open window', () => {
    const at = (left: number, top: number, width: number, height: number) => ({ left, top, right: left + width, bottom: top + height });
    const bar = { width: 500, height: 44 };
    const screen = { width: 1440, height: 900 };
    // A window in the middle leaves room below it.
    const middle = at(460, 45, 520, 810);
    expect(freeSpot(bar, screen, [at(900, 810, 60, 32)], middle)).toEqual({ left: 932, top: 848 });
    // One that fills a phone, with buttons at the top and the bottom: just above the lower ones.
    const phone = { width: 390, height: 844 };
    const spot = freeSpot({ width: 374, height: 54 }, phone, [at(300, 10, 80, 44), at(16, 790, 358, 44)], at(0, 0, 390, 844));
    expect(spot).toEqual({ left: 8, top: 734 });
  });

  it('a new visitor hears of it once', () => {
    render(<HelpHint />);
    expect(screen.getByRole('note').textContent).toContain('Help shows what everything is for');
    cleanup();
    render(<HelpHint />);
    expect(screen.queryByRole('note')).toBeNull();
  });

  it.each<[EditorLevel, boolean, boolean]>([
    ['simple', false, false],
    ['advanced', false, false],
    ['advanced', false, true],
    ['advanced', true, false],
  ])('has its switch in %s (phone %s, tablet %s)', async (level, isMobile, isTablet) => {
    Object.assign(point, { isMobile, isTablet });
    useEditorLevelStore.setState({ level });
    render(<AppShell />);
    await settle();
    // A phone has it in the menu.
    if (level === 'advanced' && isMobile) press(screen.getByRole('button', { name: 'More' }));
    press(screen.getByRole('button', { name: /^Help(: press anything.*)?$/ }));
    expect(screen.getByRole('button', { name: /^Leave Help/ })).toBeTruthy();
  }, 60_000);
});
