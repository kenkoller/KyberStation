// @vitest-environment jsdom
// Live code: the text field, what reaches the design, and what the preview does with it.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BladeEngine, type BladeConfig } from '@kyberstation/engine';
import { PhaseBar } from '@/components/editor/composition/PhaseBar';
import { LiveCodePage } from '@/components/editor/live-code/LiveCodePage';
import { DesignSourceBar } from '@/components/editor/live-code/DesignSourceBar';
import { suggest } from '@/components/editor/live-code/complete';
import { nudged } from '@/components/editor/live-code/CodeEditor';
import { configPreset } from '@/lib/chassisConfig';
import { planEngineRender } from '@/lib/engineRenderMode';
import { codeTiming, designCode, previewCode, previewConfig } from '@/lib/liveCode';
import { PHASE_SETS, withPhaseSet } from '@/lib/phases';
import { decodeGlyphToConfig, encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { useBladeStore } from '@/stores/bladeStore';
import { useLiveCodeStore } from '@/stores/liveCodeStore';

const start = useBladeStore.getState().config;
const raw = () => useBladeStore.getState().config.importedRawCode;
const field = () => screen.getByLabelText('Style code') as HTMLTextAreaElement;
const type = (text: string, at = text.length) => {
  fireEvent.change(field(), { target: { value: text, selectionStart: at, selectionEnd: at } });
  act(() => { vi.advanceTimersByTime(400); });
};

beforeEach(() => {
  vi.useFakeTimers();
  useBladeStore.setState({ config: { ...start, importedRawCode: undefined, importedSource: undefined, importedAt: undefined } });
  useLiveCodeStore.setState({ draft: null, ownNames: [], setAside: null });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the page', () => {
  it('starts from the code the controls make', () => {
    render(<LiveCodePage />);
    expect(field().value).toBe(designCode(useBladeStore.getState().config));
    expect(field().value).toContain('InOutTrL<');
    expect(screen.getByRole('status').textContent).toContain('The controls drive this blade');
    expect(raw()).toBeUndefined();
  });

  it('gives right code to the design, and keeps the last right one while there is a mistake', () => {
    render(<LiveCodePage />);
    type('Layers<Red,InOutTrL<TrWipe<200>,TrWipeIn<400>>>');
    expect(raw()).toBe('StylePtr<Layers<Red,InOutTrL<TrWipe<200>,TrWipeIn<400>>>>()');
    expect(useBladeStore.getState().config.importedSource).toBe('Live code');
    expect(screen.getByRole('status').textContent).toContain('This code drives the blade');

    type('Layers<Red,InOutTrL<TrWipe<200>,TrWipeIn<400>>,Mult<Int<1>,Int<2>,Int<3>>>');
    expect(raw()).toContain('Layers<Red,InOutTrL');
    expect(raw()).not.toContain('Mult');
    expect(screen.getByRole('status').textContent).toContain('keep the last code that worked');
    expect(screen.getByText(/A place|This place needs a color/)).toBeTruthy();
    fireEvent.click(screen.getByText('Drop my changes'));
    expect(field().value).toBe(raw());
  });

  it('goes back to the controls and to the code again', () => {
    render(<LiveCodePage />);
    type('StylePtr<Red>()');
    fireEvent.click(screen.getByText('Go back to the controls'));
    expect(raw()).toBeUndefined();
    expect(useBladeStore.getState().config.style).toBe(start.style);
    fireEvent.click(screen.getByText('Use my code again'));
    expect(raw()).toBe('StylePtr<Red>()');
  });

  it('shows another design when one is loaded or undone, not the old draft', () => {
    render(<LiveCodePage />);
    type('Red<');
    act(() => useBladeStore.getState().loadPreset({ ...start, importedRawCode: 'StylePtr<Blue>()' }));
    expect(field().value).toBe('StylePtr<Blue>()');
  });

  it('takes a name that is not in ProffieOS once you say it is yours', () => {
    render(<LiveCodePage />);
    type('Layers<Red,MyOwnLayer<5>>');
    expect(raw()).toBeUndefined();
    fireEvent.click(screen.getByText('It’s my own template'));
    act(() => { vi.advanceTimersByTime(400); });
    expect(raw()).toBe('StylePtr<Layers<Red,MyOwnLayer<5>>>()');
    expect(screen.getByLabelText('Good to know').textContent).toContain('The preview can’t run MyOwnLayer');
  });

  it('changes a color in place', () => {
    render(<LiveCodePage />);
    type('Mix<Int<5>,Red,Rgb<0,0,9>>', 0);
    fireEvent.change(screen.getByLabelText('Change color 2, Rgb<0,0,9>'), { target: { value: '#0a141e' } });
    act(() => { vi.advanceTimersByTime(400); });
    expect(raw()).toBe('StylePtr<Mix<Int<5>,Red,Rgb<10,20,30>>>()');
  });

  it('completes names from the keyboard', () => {
    render(<LiveCodePage />);
    type('Layers<Red,', 11);
    type('Layers<Red,Simple', 17);
    expect(screen.getByRole('listbox').textContent).toContain('SimpleClashL');
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(field().value).toBe('Layers<Red,SimpleClashL<White>');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('never runs what is typed', () => {
    render(<LiveCodePage />);
    type('</textarea><script>window.hacked=1</script>');
    expect((window as { hacked?: number }).hacked).toBeUndefined();
    expect(document.querySelector('script')).toBeNull();
  });
});

describe('helpers', () => {
  it('suggests only what fits', () => {
    expect(suggest('LockupTrL<Red,Tr', 16).every((s) => s.kind === 'transition')).toBe(true);
    expect(suggest('TransitionEffectL<TrFade<3>,', 28)[0]?.name).toMatch(/^EFFECT_/);
    expect(suggest('TrFade<', 7)).toEqual([]);
  });

  it('nudges numbers and keeps colors in range', () => {
    expect(nudged('TrFade<300>', 8, 1)?.text).toBe('325');
    expect(nudged('TransitionLoopL<TrFade<3>>', 23, -10)?.text).toBe('0');
    expect(nudged('Rgb<250,0,0>', 5, 10)?.text).toBe('255');
    expect(nudged('Red', 1, 1)).toBeNull();
  });
});

describe('a design with its own code', () => {
  const code = 'StylePtr<Layers<Rgb<255,0,0>,InOutTrL<TrCenterWipe<700>,TrFade<900>>>>()';
  const design = { ...start, importedRawCode: code, importedSource: 'Live code' } as BladeConfig;

  it('goes into config.h and through a share link unchanged', () => {
    expect(configPreset(design, { fontName: 'f', presetName: 'p' }).styleCodes[0]).toContain(code);
    const back = decodeGlyphToConfig(encodeGlyphFromConfig(design));
    expect(back.importedRawCode).toBe(code);
  });

  it('lights up in the preview the way the code says', () => {
    expect(codeTiming(code).change).toMatchObject({ ignition: 'center', ignitionMs: 700, retractionMs: 900 });
    expect(previewConfig(design)).toMatchObject({ ignition: 'center', ignitionMs: 700, importedRawCode: code });
    expect(design.ignition).toBe(start.ignition);
    expect(codeTiming('StylePtr<Red>()').staysLit).toBe(true);
    expect(codeTiming('StyleNormalPtr<Red,White,300,800>()').staysLit).toBe(false);
  });

  it('shows the rest of a style when the preview can’t run a part', () => {
    const own = 'StylePtr<Layers<Rgb<255,0,0>,NotThere<Int<5>>>>()';
    expect(previewCode(own).leftOut).toEqual(['NotThere']);
    const config = { ...start, importedRawCode: own };
    const plan = planEngineRender(config, { boardId: 'proffie-v3', hardwarePreview: true });
    const engine = new BladeEngine();
    engine.setRenderMode(plan.mode);
    engine.setPreviewTemplate(plan.previewTemplate);
    engine.ignite();
    for (let i = 0; i < 60; i++) engine.update(16, config);
    expect(engine.templateError).toBeNull();
    expect([...engine.getPixels().slice(0, 3)]).toEqual([255, 0, 0]);
  });

  it('is announced next to the controls, with a way back', () => {
    useBladeStore.setState({ config: design });
    render(<DesignSourceBar section="color" />);
    expect(screen.getByRole('status').textContent).toContain('Your own code drives this blade');
    fireEvent.click(screen.getByText('Use the controls'));
    expect(raw()).toBeUndefined();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('takes the place of the choice of phase, which would change nothing', () => {
    useBladeStore.setState({ config: withPhaseSet({ ...start }, PHASE_SETS[0]!) });
    render(<><DesignSourceBar section="phases" /><PhaseBar /></>);
    expect(screen.getByRole('group', { name: 'Phase to edit' })).toBeTruthy();
    act(() => useBladeStore.setState({ config: { ...useBladeStore.getState().config, importedRawCode: design.importedRawCode, importedSource: design.importedSource } }));
    expect(screen.getByRole('status').textContent).toContain('drives this blade');
    expect(screen.queryByRole('group', { name: 'Phase to edit' })).toBeNull();
  });
});
