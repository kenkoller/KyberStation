// ─── The editor offers what the export can do ───

import { describe, it, expect } from 'vitest';
import { BUILT_IN_MODULATORS, parseExpression, type SerializedBinding } from '@kyberstation/engine';
import {
  describeRoutes,
  generateStyleCode,
  ROUTE_EVENTS,
  ROUTE_SOURCES,
  whySourceNotLive,
  type BladeConfig as ExportConfig,
} from '@kyberstation/codegen';
import { MODULATION_RECIPES } from '@kyberstation/presets';
import { DEFAULT_CONFIG } from '../stores/bladeStore';
import { planEngineRender } from '../lib/engineRenderMode';
import { getModulatableParameters } from '../lib/parameterGroups';
import { propEvents } from '../lib/propFileProfiles';
import { PROP_FILES } from '../lib/propFiles';
import { COMBINE_MODES, SOURCE_GROUPS, fromSourceKey, sourceKeyOf, sourceName, sourceSays } from '../lib/routing';

const route = (fields: Partial<SerializedBinding>): SerializedBinding => ({
  id: 'r', source: 'swing', expression: null, target: 'emitterFlare', combinator: 'add', amount: 0.6, bypassed: false, ...fields,
});
const design = (...bindings: SerializedBinding[]) => ({ ...DEFAULT_CONFIG, modulation: { version: 1 as const, bindings } });
/** What the sliders need before they show. */
const ALL_ON = {
  noiseIntensity: 60, colorBrightnessWave: 60, colorFlickerRate: 60, motionSwingBrighten: 60, emitterFlare: 60,
  blendSecondaryStyle: 'pulse', tipColor: { r: 255, g: 0, b: 0 }, tipLength: 20,
};
const report = (...bindings: SerializedBinding[]) => describeRoutes(design(...bindings) as unknown as ExportConfig);

describe('sources', () => {
  const offered = SOURCE_GROUPS.flatMap((g) => g.modulatorIds);

  it('offers each source that runs, once', () => {
    expect([...offered].sort()).toEqual(Object.keys(ROUTE_SOURCES).sort());
  });

  it('leaves out only what the export refuses', () => {
    const left = BUILT_IN_MODULATORS.map((m) => m.id as string).filter((id) => !offered.includes(id));
    expect(left).toEqual(['preon']);
    expect(whySourceNotLive('preon')).not.toBeNull();
  });

  it('uses the same names everywhere, each only once', () => {
    for (const m of BUILT_IN_MODULATORS) {
      if (m.id !== 'preon') expect(m.displayName, m.id as string).toBe(ROUTE_SOURCES[m.id as string]!.name);
    }
    const names = offered.map(sourceName);
    expect(new Set(names).size).toBe(names.length);
    for (const id of offered) expect(sourceSays(id)).toMatch(/\.$/);
  });

  it('knows every event of every prop file, and keeps it through the dropdown', () => {
    for (const prop of PROP_FILES) {
      for (const { id: event } of propEvents(prop.id)) {
        const saved = route({ source: 'aux-click', triggerEvent: event });
        const picked = fromSourceKey(sourceKeyOf(saved));
        const again = picked.triggerEvent ? ROUTE_EVENTS[picked.triggerEvent] : ROUTE_SOURCES[picked.source];
        expect(again, `${prop.id} ${event}`).toBe(ROUTE_EVENTS[event]);
      }
    }
  });
});

describe('every slider on offer runs live, and the preview plays the export', () => {
  it.each(getModulatableParameters().map((p) => p.path))('%s', (target) => {
    // A slider at 0 is already the lowest, whatever it is multiplied by.
    for (const { id: combinator } of COMBINE_MODES.filter((mode) => !['multiply', 'min'].includes(mode.id))) {
      expect(report(route({ target, combinator })), combinator).toMatchObject([{ live: true }]);
    }
    const config = { ...design(route({ target })), ...ALL_ON };
    const { previewTemplate } = planEngineRender(config, { boardId: 'proffie-v3.9', hardwarePreview: true });
    expect(previewTemplate).toBe(generateStyleCode(config as unknown as ExportConfig, { comments: false }));
    expect(previewTemplate).toContain('SwingSpeed<400>');
  });
});

describe('recipes', () => {
  it.each(MODULATION_RECIPES.map((r) => [r.name, r] as const))('%s runs live and shows on the default blade', (_name, recipe) => {
    for (const r of report(...(recipe.bindings as unknown as SerializedBinding[]))) {
      expect(r).toMatchObject({ live: true, note: null });
    }
  });

  it('formulas are saved with the tree their text gives', () => {
    for (const { expression } of MODULATION_RECIPES.flatMap((r) => r.bindings)) {
      if (expression) expect(parseExpression(expression.source)).toEqual(expression.ast);
    }
  });
});
