// ─── Audio A/B — Sidebar A/B v2 Phase 4d component contract tests ─────
//
// Pins down the contract of the audio Column A / Column B / wrapper:
//
//   1. Catalog drift sentinels (MIXER_CONTROLS /
//      EFFECT_PRESETS / AUDIO_SUBTABS counts + ids)
//   2. Column A renders a row per library font + filter input
//   3. Column A active-row matches `audioFontStore.fontName`
//   4. Column A says in words what a font lacks
//   5. Column B sticky header reflects the loaded font name + manifest
//      summary
//   6. Column B sub-tab nav exposes 4 buttons (events / mixer / presets
//      / sequencer)
//   7. Column B opens on the sounds
//   8. Column B Mixer sub-tab renders all 12 MIXER_CONTROLS sliders
//   9. Column B Presets sub-tab renders all 6 EFFECT_PRESETS chains
//  10. AudioAB wrapper mounts MainContentABLayout with both columns
//
// Pattern matches `mainContentABLayout.test.tsx` and other A/B tests:
// `react-dom/server`'s `renderToStaticMarkup` — no jsdom dep.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';

// ── Hoisted mock state ────────────────────────────────────────────────

const mockState = vi.hoisted(() => ({
  fontName: null as string | null,
  manifest: null as null | {
    files: { name: string; category: string; size: number }[];
    smoothSwingPairs: string[];
    categories: Record<string, number>;
  },
  isLoading: false,
  loadProgress: 0,
  warnings: [] as string[],
  libraryHandle: null as null | { name: string },
  libraryFonts: [] as Array<{
    name: string;
    fileCount: number;
    completeness: 'complete' | 'partial' | 'minimal';
    format: string;
    hasSmoothSwing: boolean;
    smoothSwingPairCount: number;
    totalSizeBytes: number;
    categories: Record<string, number>;
    missingCategories: string[];
  }>,
  libraryPath: '',
  isScanning: false,
  scanProgress: { scanned: 0, currentName: '' },
  mixerValues: {
    bass: 0,
    mid: 0,
    treble: 0,
    distortion: 0,
    reverb: 0,
    delay: 0,
    chorus: 0,
    phaser: 0,
    bitcrusher: 0,
    pitchShift: 0,
    compressor: 0,
    volume: 80,
  } as Record<string, number>,
  activePresetId: null as string | null,
  config: {
    name: 'Obi-Wan ANH',
    style: 'stable',
    ignition: 'standard',
    baseColor: { r: 0, g: 140, b: 255 },
  } as Record<string, unknown>,
  columnAWidth: 280,
  useABLayout: true,
  hydrateLibraryCalls: 0,
  loadFontCalls: 0,
}));

// ── Store mocks ───────────────────────────────────────────────────────

vi.mock('@/stores/audioFontStore', () => {
  const useAudioFontStore = ((selector: (s: unknown) => unknown) =>
    selector({
      fontName: mockState.fontName,
      manifest: mockState.manifest,
      sounds: [],
      isLoading: mockState.isLoading,
      loadProgress: mockState.loadProgress,
      warnings: mockState.warnings,
      libraryHandle: mockState.libraryHandle,
      libraryFonts: mockState.libraryFonts,
      libraryPath: mockState.libraryPath,
      isScanning: mockState.isScanning,
      scanProgress: mockState.scanProgress,
      hydrateLibrary: () => {
        mockState.hydrateLibraryCalls += 1;
        return Promise.resolve();
      },
      setLibraryHandle: () => Promise.resolve(),
      scanLibrary: () => Promise.resolve(),
      clearFont: () => {
        mockState.fontName = null;
        mockState.manifest = null;
      },
    })) as unknown as {
    (selector: (s: unknown) => unknown): unknown;
    getState: () => Record<string, unknown>;
  };
  useAudioFontStore.getState = () => ({
    libraryHandle: mockState.libraryHandle,
    scanLibrary: () => Promise.resolve(),
  });
  return { useAudioFontStore };
});

vi.mock('@/stores/audioMixerStore', () => {
  const useAudioMixerStore = ((selector: (s: unknown) => unknown) =>
    selector({
      mixerValues: mockState.mixerValues,
      activePresetId: mockState.activePresetId,
      setMixerValue: () => {},
      applyPreset: () => {},
    })) as unknown as {
    (selector: (s: unknown) => unknown): unknown;
  };
  return { useAudioMixerStore };
});

vi.mock('@/stores/bladeStore', () => {
  const useBladeStore = ((selector: (s: unknown) => unknown) =>
    selector({ config: mockState.config })) as unknown as {
    (selector: (s: unknown) => unknown): unknown;
  };
  return { useBladeStore };
});

vi.mock('@/stores/uiStore', () => {
  const REGION_LIMITS = {
    columnAWidth: { min: 220, max: 400, default: 280 },
  };
  const useUIStore = ((selector: (s: unknown) => unknown) =>
    selector({
      columnAWidth: mockState.columnAWidth,
      setColumnAWidth: (n: number) => {
        mockState.columnAWidth = n;
      },
      useABLayout: mockState.useABLayout,
    })) as unknown as {
    (selector: (s: unknown) => unknown): unknown;
  };
  return { useUIStore, REGION_LIMITS };
});

vi.mock('@/hooks/useAudioEngine', () => ({
  useAudioEngine: () => ({
    loadFont: () => {
      mockState.loadFontCalls += 1;
      return Promise.resolve();
    },
    playEvent: () => true,
    stopHum: () => {},
  }),
}));


vi.mock('@/lib/toastManager', () => ({
  toast: {
    warning: () => {},
    error: () => {},
  },
}));

vi.mock('@/components/editor/TimelinePanel', () => ({
  TimelinePanel: () => createElement('div', { 'data-testid': 'timeline-stub' }),
}));

// ── Imports under test ────────────────────────────────────────────────

import { AudioAB } from '@/components/editor/audio/AudioAB';
import { AudioColumnA } from '@/components/editor/audio/AudioColumnA';
import { AudioColumnB } from '@/components/editor/audio/AudioColumnB';
import {
  MIXER_CONTROLS,
  EFFECT_PRESETS,
  AUDIO_SUBTABS,
  DEFAULT_AUDIO_SUBTAB,
} from '@/components/editor/audio/audioCatalog';

// ── Helpers ───────────────────────────────────────────────────────────

function htmlA(): string {
  return renderToStaticMarkup(createElement(AudioColumnA));
}

function htmlB(): string {
  return renderToStaticMarkup(createElement(AudioColumnB));
}

function htmlAB(): string {
  return renderToStaticMarkup(createElement(AudioAB));
}

type LibraryFontFixture = {
  name: string;
  fileCount: number;
  completeness: 'complete' | 'partial' | 'minimal';
  format: string;
  hasSmoothSwing: boolean;
  smoothSwingPairCount: number;
  totalSizeBytes: number;
  categories: Record<string, number>;
  missingCategories: string[];
};

const SAMPLE_LIBRARY_FONTS: LibraryFontFixture[] = [
  {
    name: 'SmthJedi',
    fileCount: 56,
    completeness: 'complete',
    format: 'proffie',
    hasSmoothSwing: true,
    smoothSwingPairCount: 4,
    totalSizeBytes: 3_500_000,
    categories: { hum: 1, swing: 8, clash: 12 },
    missingCategories: [],
  },
  {
    name: 'KyloDark',
    fileCount: 32,
    completeness: 'partial',
    format: 'cfx',
    hasSmoothSwing: false,
    smoothSwingPairCount: 0,
    totalSizeBytes: 1_800_000,
    categories: { hum: 1, swing: 6, clash: 4 },
    missingCategories: ['drag'],
  },
  {
    name: 'CustomFont',
    fileCount: 12,
    completeness: 'minimal',
    format: 'generic',
    hasSmoothSwing: false,
    smoothSwingPairCount: 0,
    totalSizeBytes: 900_000,
    categories: { hum: 1, swing: 2 },
    missingCategories: ['blast', 'lockup', 'drag'],
  },
];

const SAMPLE_MANIFEST = {
  files: [
    { name: 'hum.wav', category: 'hum', size: 100_000 },
    { name: 'swing01.wav', category: 'swing', size: 80_000 },
  ],
  smoothSwingPairs: ['swingl01.wav+swingh01.wav'],
  categories: { hum: 1, swing: 1 },
};

beforeEach(() => {
  mockState.fontName = null;
  mockState.manifest = null;
  mockState.isLoading = false;
  mockState.loadProgress = 0;
  mockState.warnings = [];
  mockState.libraryHandle = null;
  mockState.libraryFonts = [];
  mockState.libraryPath = '';
  mockState.isScanning = false;
  mockState.mixerValues = {
    bass: 0,
    mid: 0,
    treble: 0,
    distortion: 0,
    reverb: 0,
    delay: 0,
    chorus: 0,
    phaser: 0,
    bitcrusher: 0,
    pitchShift: 0,
    compressor: 0,
    volume: 80,
  };
  mockState.activePresetId = null;
  mockState.columnAWidth = 280;
  mockState.useABLayout = true;
  mockState.hydrateLibraryCalls = 0;
  mockState.loadFontCalls = 0;
});

// ─── (a) Catalog drift sentinels ──────────────────────────────────────

describe('audio catalog drift sentinels', () => {
  it('MIXER_CONTROLS has 3 EQ + 8 effects + 1 master = 12', () => {
    const eq = MIXER_CONTROLS.filter((c) => c.category === 'eq');
    const fx = MIXER_CONTROLS.filter((c) => c.category === 'effects');
    const master = MIXER_CONTROLS.filter((c) => c.category === 'master');
    expect(eq).toHaveLength(3);
    expect(fx).toHaveLength(8);
    expect(master).toHaveLength(1);
    expect(MIXER_CONTROLS).toHaveLength(12);
  });

  it('EFFECT_PRESETS has the canonical 6 chains', () => {
    expect(EFFECT_PRESETS).toHaveLength(6);
    expect(EFFECT_PRESETS.map((p) => p.id)).toEqual([
      'clean',
      'kylo-unstable',
      'cave-echo',
      'lo-fi-retro',
      'underwater',
      'force-tunnel',
    ]);
  });

  it('AUDIO_SUBTABS has the canonical 5 sub-tabs and the default is events', () => {
    expect(AUDIO_SUBTABS).toHaveLength(5);
    expect(AUDIO_SUBTABS.map((t) => t.id)).toEqual([
      'events',
      'swing',
      'mixer',
      'presets',
      'sequencer',
    ]);
    expect(DEFAULT_AUDIO_SUBTAB).toBe('events');
  });
});

// ─── (b) Column A render contract ─────────────────────────────────────

describe('AudioColumnA — render contract', () => {
  it('renders the filter input with a placeholder reflecting library size', () => {
    mockState.libraryFonts = SAMPLE_LIBRARY_FONTS.slice(0, 2);
    const markup = htmlA();
    expect(markup).toContain('Filter 2 fonts');
    expect(markup).toContain('id="audio-font-filter"');
  });

  it('renders one row per library font (drift sentinel — count tracks libraryFonts.length)', () => {
    mockState.libraryFonts = SAMPLE_LIBRARY_FONTS;
    const markup = htmlA();
    for (const font of SAMPLE_LIBRARY_FONTS) {
      expect(markup).toContain(font.name);
      expect(markup).toContain(`audio-font-row-${font.name}`);
    }
    // Row count via id matches font count.
    const rowMatches = markup.match(/id="audio-font-row-/g) ?? [];
    expect(rowMatches.length).toBe(SAMPLE_LIBRARY_FONTS.length);
  });

  it('marks the loaded font row as aria-selected="true"', () => {
    mockState.libraryFonts = SAMPLE_LIBRARY_FONTS;
    mockState.fontName = 'SmthJedi';
    const markup = htmlA();
    // The loaded row has aria-selected=true.
    expect(markup).toMatch(
      /id="audio-font-row-SmthJedi"[^>]*aria-selected="true"/,
    );
    // A non-loaded row has aria-selected=false.
    expect(markup).toMatch(
      /id="audio-font-row-KyloDark"[^>]*aria-selected="false"/,
    );
  });

  it('shows the library path when a library handle is configured', () => {
    mockState.libraryHandle = { name: 'fonts-folder' };
    mockState.libraryPath = 'fonts-folder';
    const markup = htmlA();
    expect(markup).toContain('fonts-folder');
    expect(markup).toContain('Library:');
  });

  it('surfaces an empty-state message when there are no fonts at all', () => {
    const markup = htmlA();
    // No library, no imported font — say where to add one.
    expect(markup).toContain('No fonts yet. Under Sounds you can open one');
  });

  it('leaves the filter out until there are fonts to filter', () => {
    expect(htmlA()).not.toContain('audio-font-filter');
  });

  it('says in words what a font lacks, not only with a color', () => {
    mockState.libraryFonts = [
      { ...SAMPLE_LIBRARY_FONTS[0], completeness: 'complete', format: 'proffie' },
      { ...SAMPLE_LIBRARY_FONTS[1], completeness: 'partial', format: 'cfx' },
    ];
    const markup = htmlA();
    expect(markup.match(/>some sounds missing</g)).toHaveLength(1);
    expect(markup.match(/>made for CFX</g)).toHaveLength(1);
  });
});

// ─── (c) Column B render contract ─────────────────────────────────────

describe('AudioColumnB — render contract', () => {
  it('header reads "No font loaded" when the audio store has no font', () => {
    const markup = htmlB();
    expect(markup).toContain('No font loaded');
  });

  it('header reflects the loaded font name + manifest file count', () => {
    mockState.fontName = 'SmthJedi';
    mockState.manifest = SAMPLE_MANIFEST;
    const markup = htmlB();
    expect(markup).toContain('SmthJedi');
    // 2 files in the sample manifest → "2 files".
    expect(markup).toContain('2 files');
    expect(markup).toContain('1 SmoothSwing');
  });

  it('renders 5 sub-tab buttons with role="tab"', () => {
    const markup = htmlB();
    for (const tab of AUDIO_SUBTABS) {
      expect(markup).toContain(`>${tab.label}</button>`);
    }
    // Aggregate count of role="tab" should match the catalog.
    const tabMatches = markup.match(/role="tab"/g) ?? [];
    expect(tabMatches.length).toBe(AUDIO_SUBTABS.length);
  });

  it('opens on the sounds, with a way to choose a font', () => {
    expect(htmlB()).toContain('Choose a font folder');
  });

  it('says how to keep a whole folder of fonts in the list', () => {
    // On the server there is no `showDirectoryPicker`, as in Firefox.
    expect(htmlB()).toContain('keep a whole folder of fonts in the list');
  });
});

// ─── (d) AudioAB wrapper ──────────────────────────────────────────────

describe('AudioAB — wrapper integration', () => {
  it('mounts MainContentABLayout with both columns + the expected resize label', () => {
    mockState.libraryFonts = SAMPLE_LIBRARY_FONTS;
    const markup = htmlAB();
    // The wrapper mounts the split layout (not the single-panel fallback).
    expect(markup).toContain('data-mainab-layout="split"');
    expect(markup).toContain('data-mainab-column="a"');
    expect(markup).toContain('data-mainab-column="b"');
    // Both column data-testids are present.
    expect(markup).toContain('data-testid="audio-column-a"');
    expect(markup).toContain('data-testid="audio-column-b"');
    // The resize handle uses our label.
    expect(markup).toContain('Font list width');
  });
});
