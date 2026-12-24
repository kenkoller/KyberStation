// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GestureControlPanel } from '@/components/editor/GestureControlPanel';
import { PROP_FILES } from '@/lib/propFiles';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { usePresetListStore } from '@/stores/presetListStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const config = () => useBladeStore.getState().config;
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const saber = (id: string) => useSaberProfileStore.getState().assignChassis(id, 'Test');
const output = () => screen.getByRole('status').textContent;

beforeEach(() => {
  localStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  usePresetListStore.getState().clearList();
  useBladeStore.setState({ config: { ...DEFAULT_CONFIG } });
});
afterEach(cleanup);

describe('Gesture Controls', () => {
  it('shows the saber’s own prop as chosen, and offers the others', () => {
    saber('89sabers-v3.9-bt');
    render(<GestureControlPanel />);
    expect(screen.getByRole('button', { pressed: true, name: /Usual for your saber/ }).textContent).toMatch(/^Fett263/);
    for (const { header } of PROP_FILES) expect(screen.getByText(header)).toBeTruthy();
    press(/^BC/);
    expect(config().propFileId).toBe('bc');
    expect(screen.getByText('BC switches')).toBeTruthy();
  });

  it('keeps the switches of a prop while another one is chosen', () => {
    render(<GestureControlPanel />);
    fireEvent.click(screen.getByRole('checkbox', { name: /^Swing On Swing/ }));
    expect(output()).toContain('#define FETT263_SWING_ON');
    press(/^SA22C/);
    expect(output()).toBe('Your switches add nothing to config.h yet.');
    press(/^Fett263/);
    expect(output()).toContain('#define FETT263_SWING_ON');
  });

  it('writes a number with its value and explains a missing partner', () => {
    render(<GestureControlPanel />);
    fireEvent.click(screen.getByRole('checkbox', { name: /^Swing On speed/ }));
    expect(config().gestureDefines).toEqual(['FETT263_SWING_ON_SPEED 250']);
    expect(screen.getByText('Needs Swing On or Swing On with preon.')).toBeTruthy();
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Swing On speed' }), { target: { value: '400' } });
    expect(config().gestureDefines).toEqual(['FETT263_SWING_ON_SPEED 400']);
  });

  it('shows the button map for one and two buttons', () => {
    render(<GestureControlPanel />);
    const map = within(screen.getByRole('region', { name: 'Button Action Map' }));
    expect(map.getByRole('row', { name: /^Click AUX/ }).textContent).toContain('Blast');
    press('1 button');
    expect(map.queryByRole('row', { name: /AUX/ })).toBeNull();
  });

  it('finds a switch by name', () => {
    render(<GestureControlPanel />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'rehears' } });
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  });

  it('warns about Sabertrio, a pasted config.h and Two Spells', () => {
    saber('sabertrio-standard');
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, style: 'twoSpells' } });
    render(<GestureControlPanel />);
    expect(screen.getAllByRole('note').map((n) => n.textContent).join()).toMatch(/needs its own prop file.*Two Spells, .* need the Fett263 prop/);
    expect(screen.getByRole('button', { pressed: true, name: /own prop/ })).toBeTruthy();
    cleanup();
    saber('custom-paste');
    useBladeStore.setState({ config: { ...DEFAULT_CONFIG, propFileId: 'bc' } });
    render(<GestureControlPanel />);
    expect(screen.getByRole('note').textContent).toMatch(/You pasted your own config\.h/);
  });
});
