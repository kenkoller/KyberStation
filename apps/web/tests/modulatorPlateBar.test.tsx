// ─── Source plates ───

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';

// ── Hoisted mock state for the board-profile gate ─────────────────────
//
// Each test can flip the gate via `setBoardId(...)` — that lets us
// verify both the rendering-allowed and rendering-blocked paths.

type GlobalWithBoardId = {
  __plateBarTestBoardId: string;
};

(globalThis as unknown as GlobalWithBoardId).__plateBarTestBoardId =
  'proffieboard-v3';

function setBoardId(boardId: string): void {
  (globalThis as unknown as GlobalWithBoardId).__plateBarTestBoardId = boardId;
}

vi.mock('@/hooks/useBoardProfile', () => ({
  useBoardProfile: () => ({
    boardId: (globalThis as unknown as GlobalWithBoardId).__plateBarTestBoardId,
  }),
}));

vi.mock('@/lib/boardProfiles', () => ({
  canBoardModulate: (boardId: string) =>
    boardId === 'proffieboard-v3' || boardId === 'golden-harvest-v3',
}));

// Minimal uiStore mock — read-only of armed state, write is a no-op
// since static markup never fires onClick.
vi.mock('@/stores/uiStore', () => ({
  useUIStore: (selector: (state: unknown) => unknown) =>
    selector({
      armedModulatorId: null,
      hoveredParameterPath: null,
      setArmedModulatorId: () => {},
      setHoveredModulator: () => {},
    }),
}));

// Minimal bladeStore — empty bindings array (most tests don't care
// about reciprocal hover).
vi.mock('@/stores/bladeStore', () => ({
  useBladeStore: (selector: (state: unknown) => unknown) =>
    selector({
      config: { modulation: undefined },
    }),
}));

vi.mock('@/lib/parameterGroups', () => ({
  getParameter: () => undefined,
}));

import { ModulatorPlateBar } from '@/components/editor/routing/ModulatorPlateBar';

function html(): string {
  return renderToStaticMarkup(createElement(ModulatorPlateBar));
}

// ─── Constants under test ────────────────────────────────────────────

const V1_CORE_MODULATOR_IDS = [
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
] as const;

const WAVE_8_LITE_MODULATOR_IDS = [
  'aux-click',
  'aux-hold',
  'aux-double-click',
  'gesture-twist',
  'gesture-stab',
  'gesture-swing',
  'gesture-clash',
  'gesture-shake',
] as const;

const ALL_MODULATOR_IDS = [
  ...V1_CORE_MODULATOR_IDS,
  ...WAVE_8_LITE_MODULATOR_IDS,
] as const;

const CATEGORY_IDS = [
  'motion',
  'audio',
  'power',
  'state',
  'button',
  'gesture',
] as const;

// ─── Tests ────────────────────────────────────────────────────────────

describe('ModulatorPlateBar — board gating', () => {
  beforeEach(() => {
    setBoardId('proffieboard-v3');
  });

  it('renders the toolbar when the board supports modulation', () => {
    setBoardId('proffieboard-v3');
    const markup = html();
    expect(markup).toContain('aria-label="Sources"');
  });

  it('shows a not-supported message on boards without modulation', () => {
    setBoardId('xenopixel-v2');
    const markup = html();
    // Early-return path — no toolbar, no plates.
    expect(markup).not.toContain('aria-label="Sources"');
    expect(markup).toContain('run live sliders');
  });
});

describe('ModulatorPlateBar — full plate surface', () => {
  beforeEach(() => {
    setBoardId('proffieboard-v3');
  });

  it('renders the sensor and effect modulator plates', () => {
    const markup = html();
    for (const id of V1_CORE_MODULATOR_IDS) {
      expect(
        markup,
        `expected plate for "${id}" to render`,
      ).toContain(`data-modulator="${id}"`);
    }
  });

  it('renders the button and gesture plates', () => {
    const markup = html();
    for (const id of WAVE_8_LITE_MODULATOR_IDS) {
      expect(
        markup,
        `expected Wave 8 LITE plate for "${id}" to render`,
      ).toContain(`data-modulator="${id}"`);
    }
  });

  it('renders 18 plates in total, without preon', () => {
    const markup = html();
    expect(markup.match(/data-modulator="/g)).toHaveLength(ALL_MODULATOR_IDS.length);
    expect(ALL_MODULATOR_IDS).toHaveLength(18);
    expect(markup).not.toContain('data-modulator="preon"');
  });
});

describe('ModulatorPlateBar — category sections', () => {
  beforeEach(() => {
    setBoardId('proffieboard-v3');
  });

  it('renders all 6 category sections with stable test ids', () => {
    const markup = html();
    for (const cat of CATEGORY_IDS) {
      expect(
        markup,
        `expected category section "${cat}" to render`,
      ).toContain(`data-testid="modulator-category-${cat}"`);
    }
  });

  it('puts BUTTON section after STATE so users see the new families together near the bottom', () => {
    // Category ordering matters: existing v1.1 Core categories appear
    // first (motion → state) so longtime users find familiar plates
    // near the top; the new BUTTON + GESTURE families land below as a
    // distinct intent surface.
    const markup = html();
    const stateIdx = markup.indexOf('data-testid="modulator-category-state"');
    const buttonIdx = markup.indexOf('data-testid="modulator-category-button"');
    const gestureIdx = markup.indexOf('data-testid="modulator-category-gesture"');

    expect(stateIdx).toBeGreaterThan(-1);
    expect(buttonIdx).toBeGreaterThan(stateIdx);
    expect(gestureIdx).toBeGreaterThan(buttonIdx);
  });

  it('puts MOTION section first (familiar swing/angle/twist plates)', () => {
    const markup = html();
    const motionIdx = markup.indexOf('data-testid="modulator-category-motion"');
    const audioIdx = markup.indexOf('data-testid="modulator-category-audio"');
    expect(motionIdx).toBeGreaterThan(-1);
    expect(motionIdx).toBeLessThan(audioIdx);
  });

  it('every category section carries its label as a heading', () => {
    const markup = html();
    for (const label of ['Motion', 'Audio', 'Power and time', 'Effects', 'Buttons', 'Gestures']) {
      expect(markup).toContain(`>${label}<`);
    }
  });
});

describe('ModulatorPlateBar — drag-to-route attribute on Wave 8 plates', () => {
  beforeEach(() => {
    setBoardId('proffieboard-v3');
  });

  // Wave 5 drag-to-route requires every plate to be `draggable`. The
  // attribute is set inline on the plate's <button>; if a future
  // refactor drops it from the new BUTTON / GESTURE plates, drag-to-
  // route silently breaks for the new families. Catch that here.
  it('renders draggable buttons (the Wave 5 DnD source attribute)', () => {
    const markup = html();
    // SSR markup serializes `draggable` boolean prop as `draggable="true"`.
    expect(markup).toContain('draggable="true"');
  });

  it('exposes every Wave 8 LITE id as a label fragment so drag handlers can read it', () => {
    const markup = html();
    for (const id of WAVE_8_LITE_MODULATOR_IDS) {
      expect(markup).toContain(`data-modulator="${id}"`);
    }
  });
});
