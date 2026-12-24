// @vitest-environment jsdom
// Blade Painter and Image Scroll: what they show is what the design holds.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { generateStyleCode } from '@kyberstation/codegen';
import { afterEach, describe, expect, it } from 'vitest';
import { BladePainter } from '@/components/editor/BladePainter';
import { ImageScrollPanel, reducePicture } from '@/components/editor/ImageScrollPanel';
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
    expect((screen.getByLabelText('This color') as HTMLInputElement).value).toBe('#0a14c8');
    const before = generateStyleCode(useBladeStore.getState().config);
    fireEvent.change(screen.getByLabelText('This color'), { target: { value: '#ff0000' } });
    expect(useBladeStore.getState().config.colorPositions).toHaveLength(2);
    expect(generateStyleCode(useBladeStore.getState().config)).not.toBe(before);
  });
});

describe('Image Scroll', () => {
  it('turns the picture so its bottom is at the hilt, and see-through parts go dark', () => {
    // 2 by 2: red and clear on top, green and blue below.
    const rgba = [255, 0, 0, 255, 255, 255, 255, 0, 0, 255, 0, 255, 0, 0, 255, 255];
    expect(reducePicture(rgba, 2, 2, 1)).toEqual([0, 255, 0, 0, 0, 255, 255, 0, 0, 0, 0, 0]);
  });

  it('its time, direction and repeat all change the exported code', () => {
    useBladeStore.setState({
      config: { ...start, style: 'imageScroll', imageWidth: 3, imageHeight: 2, imageData: Array.from({ length: 18 }, (_, i) => i * 14), scrollSpeed: 3 },
    });
    render(<ImageScrollPanel />);
    const code = () => generateStyleCode(useBladeStore.getState().config);
    const seen = [code()];
    fireEvent.change(screen.getByLabelText('Seconds for the whole picture'), { target: { value: '4' } });
    seen.push(code());
    for (const name of ['Right side first', 'Both ways', 'There and back', 'Once']) {
      fireEvent.click(screen.getByRole('button', { name }));
      seen.push(code());
    }
    expect(new Set(seen).size).toBe(seen.length);
  });
});
