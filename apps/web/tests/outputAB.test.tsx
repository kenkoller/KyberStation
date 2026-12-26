// The Output section on a computer: the page list, and which page opens.
// The panels are stubbed; ExportGuide and ConfigSummary render for real.

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';

// ── Hoisted mock state ─────────────────────────────────────────────────

const mockState = vi.hoisted(() => ({
  bladeConfig: {
    name: 'Obi-Wan ANH',
    style: 'stable',
    ignition: 'standard',
    retraction: 'standard',
    ignitionMs: 300,
    retractionMs: 800,
    shimmer: 0.1,
    ledCount: 144,
    baseColor: { r: 0, g: 140, b: 255 },
    clashColor: { r: 255, g: 255, b: 255 },
    lockupColor: { r: 255, g: 200, b: 80 },
    blastColor: { r: 255, g: 255, b: 255 },
  } as Record<string, unknown>,
  bladeTopology: { presetId: 'single' } as Record<string, unknown>,
  columnAWidth: 280,
}));

// ── Store mocks ────────────────────────────────────────────────────────

vi.mock('@/stores/bladeStore', async (importOriginal) => {
  const useBladeStore = ((selector: (s: unknown) => unknown) =>
    selector({
      config: mockState.bladeConfig,
      topology: mockState.bladeTopology,
    })) as unknown as {
    (selector: (s: unknown) => unknown): unknown;
    getState: () => Record<string, unknown>;
  };
  useBladeStore.getState = () => ({
    config: mockState.bladeConfig,
    topology: mockState.bladeTopology,
  });
  return { ...(await importOriginal<typeof import('@/stores/bladeStore')>()), useBladeStore };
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
      editMode: false,
    })) as unknown as {
    (selector: (s: unknown) => unknown): unknown;
  };
  return { useUIStore, REGION_LIMITS };
});

// Stub the heavy panel components Column B mounts. We only need to
// verify the right component renders for the right step; the existing
// per-component test suites cover their internal contracts.
vi.mock('@/components/editor/CodeOutput', () => ({
  CodeOutput: () =>
    createElement('div', { 'data-testid': 'output-stub-code-output' }, 'Stub CodeOutput'),
}));

vi.mock('@/components/editor/CardWriter', () => ({
  CardWriter: () =>
    createElement('div', { 'data-testid': 'output-stub-card-writer' }, 'Stub CardWriter'),
}));

vi.mock('@/components/editor/OLEDPreview', () => ({
  OLEDPreview: () =>
    createElement('div', { 'data-testid': 'output-stub-oled-preview' }, 'Stub OLEDPreview'),
}));

vi.mock('@/components/editor/FlashPanel', () => ({
  FlashPanel: () =>
    createElement('div', { 'data-testid': 'output-stub-flash-panel' }, 'Stub FlashPanel'),
}));

import { OutputAB } from '@/components/editor/output/OutputAB';
import { OutputColumnA } from '@/components/editor/output/OutputColumnA';
import { OutputPage, type OutputTool } from '@/components/editor/output/OutputPage';
import { ConfigSummary } from '@/components/editor/output/ConfigSummary';
import { OUTPUT_STEPS, type OutputStepId } from '@/components/editor/output/outputCatalog';

const list = (activeStep: OutputStepId) =>
  renderToStaticMarkup(createElement(OutputColumnA, { activeStep, onSelect: () => {} }));
const page = (tool: OutputTool) => renderToStaticMarkup(createElement(OutputPage, { tool, onOpen: () => {} }));

beforeEach(() => {
  mockState.columnAWidth = 280;
});

describe('Output page list', () => {
  it('starts with the recommended way, then the other ways and tools', () => {
    expect(OUTPUT_STEPS.map((s) => s.id)).toEqual([
      'start',
      'export-card',
      'generate-code',
      'flash-board',
      'cost',
      'config-summary',
      'preview-oled',
    ]);
    const html = list('start');
    for (const step of OUTPUT_STEPS) {
      expect(html).toContain(step.label);
      expect(html).toContain(step.description.replace(/'/g, '&#x27;'));
    }
    expect(html.indexOf('Other ways and tools')).toBeGreaterThan(html.indexOf('output-step-row-start'));
    expect(html.indexOf('Other ways and tools')).toBeLessThan(html.indexOf('output-step-row-export-card'));
  });

  it('marks only the open page as selected', () => {
    const html = list('preview-oled');
    expect(html).toMatch(/id="output-step-row-preview-oled"[^>]*aria-selected="true"/);
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
  });
});

describe('OutputPage', () => {
  it.each([
    ['generate-code', 'output-stub-code-output'],
    ['config-summary', 'output-config-summary'],
    ['preview-oled', 'output-stub-oled-preview'],
    ['export-card', 'output-stub-card-writer'],
    ['flash-board', 'output-stub-flash-panel'],
  ] as const)('%s shows its panel', (tool, testId) => {
    expect(page(tool)).toContain(`data-testid="${testId}"`);
  });
});

describe('ConfigSummary', () => {
  it('lists the open design', () => {
    const html = renderToStaticMarkup(createElement(ConfigSummary));
    for (const text of ['Your design in short', 'Style', 'Shape', 'Base Color', 'Clash Color', 'Ignition', 'Retraction', 'LEDs', 'Board', 'ProffieOS 7.x']) {
      expect(html).toContain(text);
    }
  });
});

describe('OutputAB', () => {
  it('opens on the guide, in the split layout', () => {
    const html = renderToStaticMarkup(createElement(OutputAB));
    expect(html).toContain('data-mainab-layout="split"');
    expect(html).toContain('data-testid="output-column-a"');
    expect(html).toContain('data-testid="output-column-b"');
    expect(html).toMatch(/id="output-step-row-start"[^>]*aria-selected="true"/);
    expect(html).toContain('Which saber do you have?');
  });
});
