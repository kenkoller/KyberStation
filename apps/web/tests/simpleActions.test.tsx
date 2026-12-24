// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SimpleActions } from '@/components/simple/SimpleActions';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

const show = (style: string) => {
  useBladeStore.setState({ isOn: false, ability: null, config: { ...DEFAULT_CONFIG, style } });
  const toggle = vi.fn();
  render(<SimpleActions engineRef={{ current: null }} toggle={toggle} trigger={vi.fn()} release={vi.fn()} />);
  return toggle;
};

afterEach(cleanup);

describe('SimpleActions', () => {
  it('lights Two Spells and casts the spell', () => {
    const toggle = show('twoSpells');
    fireEvent.click(screen.getByText('Set on fire'));
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(useBladeStore.getState().ability).toEqual({ id: 4, count: 1 });
  });

  it('points Fuel Gauge straight down', () => {
    show('fuelGauge');
    fireEvent.click(screen.getByText('Point down'));
    expect(useBladeStore.getState().motionSim.angle).toBe(0);
  });

  it('keeps those buttons off other blades', () => {
    show('stable');
    for (const name of ['Freeze', 'Set on fire', 'Point down']) expect(screen.queryByText(name)).toBeNull();
  });
});
