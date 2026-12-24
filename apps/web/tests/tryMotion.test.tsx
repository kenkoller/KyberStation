// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TryMotion } from '@/components/editor/blade-style/TryMotion';
import { BLADE_STYLES, INTERACTIVE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { useBladeStore } from '@/stores/bladeStore';
import { STYLE_THUMBNAILS } from '@/lib/styleThumbnails';

afterEach(cleanup);

describe('TryMotion', () => {
  it.each(INTERACTIVE_STYLES.map((s) => [s.id, s.input] as const))('%s offers its %s input', (id, input) => {
    render(<TryMotion styleId={id} />);
    const label = { angle: 'Tilt', twist: 'Twist', swing: 'Swing', clash: /press C/, lockup: /press L/, spells: 'Freeze', battery: 'Battery', none: /in the dark/ }[input];
    expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    expect(screen.getByText(/needs firmware built from the exported config/)).toBeTruthy();
  });

  it('casts each spell, every time its button is pressed', () => {
    useBladeStore.setState({ isOn: true, ability: null });
    render(<TryMotion styleId="twoSpells" />);
    fireEvent.click(screen.getByText('Freeze'));
    expect(useBladeStore.getState().ability).toEqual({ id: 3, count: 1 });
    fireEvent.click(screen.getByText('Set on fire'));
    fireEvent.click(screen.getByText('Set on fire'));
    expect(useBladeStore.getState().ability).toEqual({ id: 4, count: 3 });
  });

  it('puts the battery back when the panel closes', () => {
    const { unmount } = render(<TryMotion styleId="fuelGauge" />);
    useBladeStore.getState().setMotionSim({ battery: 15 });
    unmount();
    expect(useBladeStore.getState().motionSim.battery).toBe(100);
  });

  it('shows nothing for a style that does not react to motion', () => {
    const { container } = render(<TryMotion styleId="stable" />);
    expect(container.innerHTML).toBe('');
  });

  it('every style in the picker has its own thumbnail', () => {
    expect(BLADE_STYLES.filter((s) => !STYLE_THUMBNAILS[s.id]).map((s) => s.id)).toEqual([]);
  });
});
