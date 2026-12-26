// @vitest-environment jsdom
// Blade Painter: what it shows is what the design holds.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { generateStyleCode } from '@kyberstation/codegen';
import { afterEach, describe, expect, it } from 'vitest';
import { BladePainter } from '@/components/editor/BladePainter';
import { useBladeStore } from '@/stores/bladeStore';

// jsdom has no pointer capture.
HTMLElement.prototype.setPointerCapture = () => {};

const start = useBladeStore.getState().config;
afterEach(() => {
  cleanup();
  useBladeStore.setState({ config: start });
});

describe('Blade Painter', () => {
  it('starts from the colors the blade already has, and changing one paints it', () => {
    useBladeStore.setState({ config: { ...start, style: 'painted', baseColor: { r: 10, g: 20, b: 200 } } });
    render(<BladePainter />);
    fireEvent.pointerDown(screen.getAllByRole('slider', { name: /^Color \d+: move it/ })[0]);
    expect((screen.getByLabelText('This color') as HTMLInputElement).value).toBe('#384fe5');
    const before = generateStyleCode(useBladeStore.getState().config);
    fireEvent.change(screen.getByLabelText('This color'), { target: { value: '#ff0000' } });
    expect(useBladeStore.getState().config.colorPositions).toHaveLength(2);
    expect(generateStyleCode(useBladeStore.getState().config)).not.toBe(before);
  });
});
