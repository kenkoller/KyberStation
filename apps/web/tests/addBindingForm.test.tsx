// ─── The form for a new live slider ───

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';

// Hoisted board-id slot for the gating test.
type GlobalWithBoardId = {
  __addBindingFormTestBoardId: string;
};

(globalThis as unknown as GlobalWithBoardId).__addBindingFormTestBoardId =
  'proffieboard-v3';

function setBoardId(boardId: string): void {
  (globalThis as unknown as GlobalWithBoardId).__addBindingFormTestBoardId = boardId;
}

vi.mock('@/hooks/useBoardProfile', () => ({
  useBoardProfile: () => ({
    boardId: (globalThis as unknown as GlobalWithBoardId)
      .__addBindingFormTestBoardId,
  }),
}));

vi.mock('@/lib/boardProfiles', () => ({
  canBoardModulate: (boardId: string) =>
    boardId === 'proffieboard-v3' || boardId === 'golden-harvest-v3',
}));

vi.mock('@/stores/bladeStore', () => ({
  useBladeStore: (selector: (state: unknown) => unknown) =>
    selector({
      addBinding: () => {},
      config: {},
    }),
}));

vi.mock('@/lib/parameterGroups', () => ({
  getModulatableParameters: () => [
    { path: 'shimmer', displayName: 'Shimmer' },
    { path: 'baseColor.r', displayName: 'Base Red' },
  ],
  getParameter: () => undefined,
}));

import { AddBindingForm } from '@/components/editor/routing/AddBindingForm';

function html(): string {
  return renderToStaticMarkup(createElement(AddBindingForm));
}

const ALL_MODULATOR_IDS = [
  'swing',
  'angle',
  'twist',
  'sound',
  'battery',
  'time',
  'clash',
  'lockup',
  'ignition',
  'retraction',
  'aux-click',
  'aux-hold',
  'aux-double-click',
  'gesture-twist',
  'gesture-stab',
  'gesture-swing',
  'gesture-clash',
  'gesture-shake',
] as const;

const OPTGROUP_LABELS = [
  'Motion',
  'Audio',
  'Power and time',
  'Effects',
  'Buttons',
  'Gestures',
] as const;

describe('AddBindingForm — board gating', () => {
  beforeEach(() => {
    setBoardId('proffieboard-v3');
  });

  it('renders the form when the board supports modulation', () => {
    setBoardId('proffieboard-v3');
    const markup = html();
    expect(markup).toContain('aria-label="New live slider"');
  });

  it('returns null on non-modulating boards', () => {
    setBoardId('xenopixel-v2');
    expect(html()).toBe('');
  });
});

describe('AddBindingForm — source dropdown population', () => {
  beforeEach(() => {
    setBoardId('proffieboard-v3');
  });

  it('renders an <option value="<id>"> for every source that runs on the saber', () => {
    const markup = html();
    for (const id of ALL_MODULATOR_IDS) {
      expect(
        markup,
        `expected <option value="${id}"> in dropdown`,
      ).toContain(`value="${id}"`);
    }
  });

  it('renders an <optgroup> for every category', () => {
    const markup = html();
    for (const label of OPTGROUP_LABELS) {
      expect(markup).toContain(`label="${label}"`);
    }
  });

  it('Buttons come before Gestures', () => {
    const markup = html();
    const buttonIdx = markup.indexOf('label="Buttons"');
    const gestureIdx = markup.indexOf('label="Gestures"');
    expect(buttonIdx).toBeGreaterThan(-1);
    expect(gestureIdx).toBeGreaterThan(buttonIdx);
  });

  it('leaves preon out, because the blade is dark then', () => {
    expect(html()).not.toContain('value="preon"');
  });

  it('offers the signals that only exist as events', () => {
    const markup = html();
    expect(markup).toContain('value="event:triple-click"');
    expect(markup).toContain('value="event:long-press"');
  });

  it('says what the picked source does', () => {
    expect(html()).toContain('How fast you swing.');
  });

  it('shows source, slider, combine and amount', () => {
    const markup = html();
    for (const id of ['source', 'target', 'combinator', 'amount']) expect(markup).toContain(`id="binding-${id}"`);
    // A label that wrapped in the middle of a word.
    expect(markup).not.toContain('Combinator');
  });
});
