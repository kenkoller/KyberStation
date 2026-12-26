// @vitest-environment jsdom
// Light Painting: every control ends up in the saber's code, wherever the
// settings are shown, and old picture designs open with their picture.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { generateStyleCode, readyAir, type AirDesign } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AirPanel } from '@/components/editor/AirPanel';
import { LayersPanel } from '@/components/editor/composition/LayersPanel';
import { LookPicker } from '@/components/editor/combat-effects/LookPicker';
import { LookPanel, ReactPanel } from '@/components/simple/panels';
import { StageNotice } from '@/components/shared/StageNotice';
import { validateBladeConfig } from '@/lib/bladeConfigIO';
import { planEngineRender } from '@/lib/engineRenderMode';
import { decodeGlyphToConfig, encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

const start = useBladeStore.getState();
const open = (change: Partial<BladeConfig> = {}) => useBladeStore.setState({ config: { ...DEFAULT_CONFIG, style: 'inTheAir', ...change } });
const design = () => useBladeStore.getState().config;
const air = () => design().air as AirDesign;
const code = () => generateStyleCode(design(), { comments: false });

/** Does something and expects other code for the saber. */
function changes(what: () => void) {
  const before = code();
  what();
  expect(code()).not.toBe(before);
}
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole('slider', { name }), { target: { value: String(value) } });

beforeEach(() => open());
afterEach(() => {
  cleanup();
  useBladeStore.setState({ config: start.config, bladeState: start.bladeState, motionSim: start.motionSim });
});

describe('its settings', () => {
  it('each change the code for the saber', () => {
    render(<AirPanel />);
    changes(() => fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'Yoda' } }));
    expect(readyAir(air()).text).toBe('YODA');
    changes(() => press('Thin'));
    changes(() => slide('Width', 70));
    changes(() => slide('Starts at', 60));
    changes(() => slide('Ends at', 90));
    changes(() => fireEvent.click(screen.getByLabelText('Mirror')));
    changes(() => press('On every swing'));
    changes(() => press('When I press blast'));
    changes(() => fireEvent.change(screen.getByLabelText('Color'), { target: { value: '#ff0000' } }));
    changes(() => fireEvent.change(screen.getByLabelText('Colors'), { target: { value: 'two' } }));
    changes(() => fireEvent.change(screen.getByLabelText('It ends in'), { target: { value: '#00ff00' } }));
    changes(() => fireEvent.change(screen.getByLabelText('Colors'), { target: { value: 'rainbow' } }));
    changes(() => fireEvent.change(screen.getByLabelText('Colors'), { target: { value: 'style' } }));
    changes(() => fireEvent.change(screen.getByLabelText('Style'), { target: { value: 'aurora' } }));
  });

  it('say how much room the dots take, and what the photo needs', () => {
    render(<AirPanel />);
    expect(screen.getByText(/Its dots take/).textContent).toMatch(/\d(\.\d)? KB/);
    const howTo = screen.getByText('How to take the photo').closest('details')!.textContent!;
    for (const needed of ['dark place', 'long exposure', '2 seconds', 'ISO 100', 'f/8', 'Mirror', 'blast button']) expect(howTo).toContain(needed);
    press('On every swing');
    expect(screen.getByText('How to take the photo').closest('details')!.textContent).not.toContain('blast');
  });

  it('keep the words until there is a picture', () => {
    render(<AirPanel />);
    const before = code();
    press('A picture');
    expect(screen.getByRole('button', { name: 'Choose a picture' })).toBeTruthy();
    expect(code()).toBe(before);
    press('Words');
    expect(screen.getByLabelText('Text')).toBeTruthy();
  });

  it('are fewer in Simple, on top of its looks', () => {
    render(<LookPanel replay={() => {}} gallery={null} onGallery={() => {}} />);
    changes(() => fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'YODA' } }));
    expect(screen.queryByRole('slider', { name: 'Width' })).toBeNull();
    cleanup();
    open({ style: 'stable' });
    render(<LookPanel replay={() => {}} gallery={null} onGallery={() => {}} />);
    expect(screen.queryByLabelText('Text')).toBeNull();
  });
});

describe('the flashes it goes without', () => {
  it('are not offered, in either editor, until every swing paints', () => {
    const looks = () => { cleanup(); render(<LookPicker effect="clash" />); return screen.queryAllByRole('radio').length; };
    const simple = () => { cleanup(); render(<ReactPanel swing={() => {}} clash={() => {}} />); return screen.queryByRole('group', { name: 'Clash color' }); };
    expect(looks()).toBe(0);
    expect(document.body.textContent).toContain('this flash is left out');
    expect(simple()).toBeNull();
    open({ air: { show: 'words', starts: 'swing' } });
    expect(looks()).toBeGreaterThan(2);
    expect(simple()).toBeTruthy();
  });
});

describe('as a layer', () => {
  it('writes over the style, and only its own settings count', () => {
    open({ style: 'stable' });
    render(<LayersPanel />);
    changes(() => press('Add light painting'));
    expect(design().layers?.[0]).toMatchObject({ kind: 'air' });
    changes(() => fireEvent.change(screen.getByLabelText('Text'), { target: { value: 'FORCE' } }));
    expect(screen.getByRole('button', { name: '“FORCE” in the air' })).toBeTruthy();
    changes(() => fireEvent.change(screen.getByLabelText('Color'), { target: { value: '#ff0000' } }));
    changes(() => slide('Strength', 50));
    expect(design().air).toBeUndefined();
  });
});

describe('around it', () => {
  it('a dark blade says why it is dark', () => {
    useBladeStore.setState({ bladeState: 'on' as never, motionSim: { ...start.motionSim, swing: 0 } });
    render(<StageNotice />);
    expect(screen.getByRole('status').textContent).toContain('Press Blast, then swing it');
    cleanup();
    open({ air: { show: 'words', starts: 'swing' } });
    render(<StageNotice />);
    expect(screen.getByRole('status').textContent).toContain('Dark until you swing it');
    cleanup();
    open({ style: 'stable' });
    render(<StageNotice />);
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('the preview runs the code even when Hardware Preview is off, but not for a Xenopixel', () => {
    const plan = (config: BladeConfig, boardId = 'proffie-v3') => planEngineRender(config, { boardId, hardwarePreview: false }).mode;
    expect(plan(design())).toBe('template-eval');
    expect(plan({ ...DEFAULT_CONFIG, layers: [{ id: 'a', kind: 'air', color: DEFAULT_CONFIG.baseColor, strength: 100, from: 0, to: 100, softness: 0 }] })).toBe('template-eval');
    expect(plan(DEFAULT_CONFIG)).toBe('proffie');
    expect(plan(design(), 'xenopixel')).toBe('xenopixel');
  });

  it('a design from a link or a file keeps its words', () => {
    open({ air: { show: 'words', text: 'NO TRY', fill: 'two', mirror: true } });
    expect(decodeGlyphToConfig(encodeGlyphFromConfig(design())).air).toEqual(design().air);
    expect(validateBladeConfig(design())).toBe(true);
    expect(validateBladeConfig({ ...design(), air: 'HELLO' })).toBe(false);
  });

  it('an old picture design opens with its picture', () => {
    const old = { ...DEFAULT_CONFIG, style: 'imageScroll', imageWidth: 2, imageHeight: 1, imageData: [255, 0, 0, 0, 0, 255], scrollSpeed: 3 };
    for (const load of ['loadPreset', 'setConfig', 'updateConfig'] as const) {
      open({ style: 'stable' });
      useBladeStore.getState()[load](old as BladeConfig);
      expect(design().style, load).toBe('inTheAir');
      expect(design().imageData, load).toBeUndefined();
      expect(air().picture, load).toMatchObject({ columns: 2, rows: 1 });
      expect(air().picture!.colors, load).toHaveLength(2);
    }
  });
});
