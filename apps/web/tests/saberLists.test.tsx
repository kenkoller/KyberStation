// @vitest-environment jsdom
// The list on a saber is the one every export uses.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CodeOutput } from '@/components/editor/CodeOutput';
import { HardwarePanel } from '@/components/editor/HardwarePanel';
import { activeCard } from '@/lib/activeCard';
import { addConfigToQueue } from '@/lib/addToQueue';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const sabers = () => useSaberProfileStore.getState();
const code = (view: { container: HTMLElement }) => view.container.querySelector('pre')!.textContent!;

beforeEach(() => {
  localStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  useBladeStore.setState({ config: DEFAULT_CONFIG });
});
afterEach(cleanup);

describe('Add to queue', () => {
  it('is what the code page makes config.h from', () => {
    sabers().assignChassis('89sabers-v3.9', 'Mine');
    const before = render(<CodeOutput />);
    expect(code(before)).not.toContain('CONFIG_PRESETS');
    before.unmount();

    addConfigToQueue({ ...DEFAULT_CONFIG, name: 'First one' });
    addConfigToQueue({ ...DEFAULT_CONFIG, name: 'Second one', style: 'fire' });
    const view = render(<CodeOutput />);
    expect(code(view)).toContain('CONFIG_PRESETS');
    expect(code(view)).toContain('"first_one"');
    expect(code(view)).toContain('"second_one"');

    fireEvent.click(screen.getByRole('button', { name: 'Only the open design' }));
    expect(code(view)).not.toContain('CONFIG_PRESETS');
  });
});

describe('Copy presets', () => {
  it('copies from the list of one saber to the list of another', () => {
    const from = sabers().assignChassis('89sabers-v3.9', 'From');
    addConfigToQueue({ ...DEFAULT_CONFIG, name: 'Keep' });
    addConfigToQueue({ ...DEFAULT_CONFIG, name: 'Leave' });
    const to = sabers().createProfile('To');
    const list = (id: string) => activeCard(sabers().profiles.find((p) => p.id === id)!)!.entries;
    sabers().copyPresetsToProfile(from.id, to.id, [list(from.id)[0].id]);
    expect(list(to.id)).toHaveLength(1);
    expect(list(to.id)[0]).toMatchObject({ fontName: 'keep', order: 0 });
    expect(list(to.id)[0].id).not.toBe(list(from.id)[0].id);
    expect(list(from.id)).toHaveLength(2);
  });
});

describe('Hardware page', () => {
  it('saves the number of LEDs with the saber, and can go back', () => {
    const saber = sabers().assignChassis('89sabers-v3.9', 'Mine');
    render(<HardwarePanel />);
    const line = () => screen.getByTestId('hw-exported-leds').textContent;
    expect(line()).toContain('config.h for Mine: 128 LEDs');
    fireEvent.change(screen.getByTestId('hw-led-override'), { target: { value: '97' } });
    expect(useBladeStore.getState().config.ledCount).toBe(97);
    expect(line()).toContain('97 LEDs');
    fireEvent.click(screen.getByRole('button', { name: /maker.s 128/ }));
    expect(sabers().profiles.find((p) => p.id === saber.id)!.bladeLeds).toBeUndefined();
    // A second blade is not the main one.
    fireEvent.click(screen.getByRole('button', { name: /^Staff/ }));
    expect(line()).toContain('128 LEDs');
    // Another design comes with its own number, for the preview.
    fireEvent.click(screen.getByRole('button', { name: 'Preview with 128' }));
    expect(useBladeStore.getState().config.ledCount).toBe(128);
    expect(line()).not.toContain('previewed with');
  });
});
