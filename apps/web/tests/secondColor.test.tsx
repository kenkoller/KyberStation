// @vitest-environment jsdom
// Some blades have a second color of their own. It can be picked in both
// editors, and what is shown before you pick is what the saber gets.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { generateStyleCode } from '@kyberstation/codegen';
import { ColorColumnA } from '@/components/editor/color/ColorColumnA';
import { ColorPanel } from '@/components/simple/panels';
import { CODEGEN_SUPPORTED_STYLE_IDS } from '@/lib/engineOnlyStyles';
import { SECOND_COLORS, secondColor } from '@/lib/secondColor';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

afterEach(cleanup);

const code = (c: object) => generateStyleCode({ ...DEFAULT_CONFIG, ...c } as never, { comments: false });

describe('the second color', () => {
  it.each(Object.keys(SECOND_COLORS))('%s: the one shown is the one exported', (style) => {
    const { key, color } = secondColor({ ...DEFAULT_CONFIG, style })!;
    expect(code({ style, [key]: color })).toBe(code({ style }));
    expect(code({ style, [key]: { r: 1, g: 2, b: 3 } })).not.toBe(code({ style }));
  });

  it('is offered for every style that has one', () => {
    // These have an editor of their own, and use it only until you change something there.
    const ownEditor = ['gradient', 'painted', 'imageScroll'];
    const has = [...CODEGEN_SUPPORTED_STYLE_IDS].filter((style) => !ownEditor.includes(style) && code({ style, gradientEnd: { r: 1, g: 2, b: 3 }, edgeColor: { r: 1, g: 2, b: 3 } }) !== code({ style }));
    expect(has.sort()).toEqual(Object.keys(SECOND_COLORS).sort());
  });

  it('can be picked in Advanced and in Simple', () => {
    useBladeStore.getState().loadPreset({ ...DEFAULT_CONFIG, style: 'duality' });
    render(<ColorColumnA />);
    fireEvent.click(screen.getByRole('tab', { name: 'Second' }));
    fireEvent.click(screen.getByText('Yoda Green'));
    expect(useBladeStore.getState().config.gradientEnd).toBeTruthy();
    cleanup();
    render(<ColorPanel />);
    expect(screen.getByText('Second color')).toBeTruthy();
  });

  it('is not offered where the blade has none', () => {
    useBladeStore.getState().loadPreset(DEFAULT_CONFIG);
    render(<ColorColumnA />);
    expect(screen.queryByRole('tab', { name: 'Second' })).toBeNull();
  });
});
