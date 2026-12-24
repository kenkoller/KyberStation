// @vitest-environment jsdom
// Presets that are written in code: the app says so wherever it names a style,
// and their colors and controls don't pretend to drive them.

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { BladeConfig } from '@kyberstation/engine';
import { CODED_PRESETS, PRESET_CODE as FROM_PRESETS } from '@kyberstation/presets';
import { DesignSourceBar } from '@/components/editor/live-code/DesignSourceBar';
import { ImportStatusBanner } from '@/components/editor/ImportStatusBanner';
import { styleOf } from '@/lib/designNames';
import { PRESET_CODE, previewCode } from '@/lib/liveCode';
import { customizedKnobs, getDeliverability } from '@/lib/deliverability';
import { deliveryLabel } from '@/lib/deliveryLabel';
import { decodeGlyphToConfig, encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { advancedParts } from '@/lib/simple/design';
import { useBladeStore } from '@/stores/bladeStore';

const [preset] = CODED_PRESETS;
const config = preset!.config as unknown as BladeConfig;

afterEach(cleanup);

describe('presets written in code', () => {
  it('sign their code the way the app expects', () => {
    expect(PRESET_CODE).toBe(FROM_PRESETS);
    expect(advancedParts(config, useBladeStore.getState().topology)).toBe('code');
  });

  it('name their style honestly', () => {
    expect(styleOf(config)).toBe('Its own code');
    expect(styleOf({ style: 'stable' })).not.toBe('Its own code');
  });

  it('say why the controls do nothing', () => {
    useBladeStore.getState().loadPreset(config);
    render(<><DesignSourceBar section="color" /><ImportStatusBanner /></>);
    expect(screen.getByText(/This preset’s own code drives this blade/)).toBeTruthy();
    expect(screen.getByText('Written in code')).toBeTruthy();
    expect(screen.queryByText(/^Imported/)).toBeNull();
  });

  it('are shown whole in the preview, and survive a share link', () => {
    for (const { id, config: c } of CODED_PRESETS) {
      const code = (c as unknown as BladeConfig).importedRawCode!;
      expect(previewCode(code).leftOut, id).toEqual([]);
      expect(decodeGlyphToConfig(encodeGlyphFromConfig(c as unknown as BladeConfig)).importedRawCode, id).toBe(code);
    }
  });

  it('never claim that an SD card can carry them', () => {
    for (const { id, config: c } of CODED_PRESETS) expect(deliveryLabel(c as unknown as BladeConfig).label, id).toBe('Needs firmware');
    for (const target of ['proffie_runtime', 'xenopixel'] as const) {
      const report = getDeliverability(config, target, { runtimeUseAdvancedVerb: true });
      expect(report.knobs.find((k) => k.knob === 'style')?.capability, target).toBe('dropped-silently');
      expect(report.summary, target).toMatch(/style.* will not reach the saber/);
    }
    expect(customizedKnobs(config).has('style')).toBe(true);
    expect(getDeliverability(config, 'proffie').knobs.find((k) => k.knob === 'style')?.capability).toBe('deliverable');
  });
});
