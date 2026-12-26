// @vitest-environment jsdom
// Setting up a saber makes a new blade. Nothing of the blade that was open may drive it.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { generateStyleCode } from '@kyberstation/codegen';
import { SaberWizard } from '@/components/onboarding/SaberWizard';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { usePreviewSaberStore } from '@/stores/previewSaberStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

beforeEach(() => {
  localStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  usePreviewSaberStore.getState().change({ width: 0.875 });
});
afterEach(cleanup);

const press = (name: RegExp) => fireEvent.click(screen.getByRole('button', { name }));

it('starts a new blade, whatever was open before', () => {
  useBladeStore.getState().loadPreset({
    ...DEFAULT_CONFIG,
    name: 'Waterfall',
    ledCount: 128,
    propFileId: 'sa22c',
    importedRawCode: 'StylePtr<Red>()',
    importedSource: 'KyberStation',
    phases: [{ id: 'a', name: 'A', look: {} }],
  } as never);
  const onClose = vi.fn();
  render(<SaberWizard open onClose={onClose} />);
  press(/^Skip for now/);
  // Nothing picked yet, so the only way on is to pick a kind, and it says so.
  expect(screen.getByText('Pick one to go on.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Continue/ })).toBeNull();
  press(/^Jedi/);
  // A color is picked already: Continue takes it.
  press(/^Continue/);
  // Classic is picked, so the last step can be left as it is.
  expect(screen.getByRole('button', { name: /^Classic/ }).getAttribute('aria-pressed')).toBe('true');
  press(/^Create saber/);

  const { config } = useBladeStore.getState();
  expect(onClose).toHaveBeenCalled();
  expect(config).toMatchObject({ name: 'Obi-Wan Blue', ignition: 'standard', ledCount: 128, propFileId: 'sa22c' });
  expect(config.importedRawCode).toBeUndefined();
  expect(config.phases).toBeUndefined();
  expect(generateStyleCode(config)).not.toContain('StylePtr<Red>');
});

it('keeps the blade and the battery with the saber, and puts the design on that blade', () => {
  render(<SaberWizard open onClose={() => {}} />);
  press(/^89sabers V3.9$/);
  press(/^Change the blade/);
  fireEvent.change(screen.getByLabelText('Which blade'), { target: { value: 'saberforge' } });
  press(/^32"/);
  fireEvent.change(screen.getByLabelText('Which battery'), { target: { value: '21700-40t' } });
  press(/^Continue/);
  press(/^Jedi/);
  press(/^Continue/);
  press(/^Classic/);
  press(/^Create saber/);
  expect(useSaberProfileStore.getState().getActiveProfile()).toMatchObject({
    hardwareProfileId: '89sabers-v3.9',
    blade: { model: 'saberforge', inches: 32, strips: 2 },
    bladeLeds: 116,
    battery: { id: '21700-40t' },
  });
  expect(useBladeStore.getState().config).toMatchObject({ ledCount: 116, stripType: 'dual-neo' });
});

it('gives the design the LEDs its maker counts with, when nobody picks a blade', () => {
  useBladeStore.getState().loadPreset({ ...DEFAULT_CONFIG, ledCount: 144 });
  render(<SaberWizard open onClose={() => {}} />);
  press(/^89sabers V3.9$/);
  expect(screen.getByTestId('setup-blade').textContent).toBe('36 inch blade, 128 LEDs, 7/8 inch thick');
  press(/^Change the blade/);
  expect(screen.getByLabelText<HTMLInputElement>('LEDs').value).toBe('128');
  press(/^Continue/);
  press(/^Jedi/);
  press(/^Continue/);
  press(/^Classic/);
  press(/^Create saber/);
  expect(useBladeStore.getState().config.ledCount).toBe(128);
  // Still the maker's number, not one the owner typed.
  expect(useSaberProfileStore.getState().getActiveProfile()!.bladeLeds).toBeUndefined();
});

it('asks one thing first, and shows the blade once a saber is picked', () => {
  render(<SaberWizard open onClose={() => {}} />);
  expect(screen.getByRole('dialog', { name: 'Set up my saber' })).toBeTruthy();
  expect(screen.getByRole('group', { name: 'Which saber do you have?' })).toBeTruthy();
  expect(screen.queryByTestId('setup-blade')).toBeNull();
  expect(screen.queryByRole('button', { name: /^Continue/ })).toBeNull();
  press(/^I'm not sure/);
  expect(screen.getByTestId('setup-blade').textContent).toMatch(/^36 inch blade/);
  expect(screen.getByText(/That’s fine/)).toBeTruthy();
  expect(screen.queryByLabelText('Which blade')).toBeNull();
  press(/^Change the blade/);
  expect(screen.getByLabelText('Which blade')).toBeTruthy();
  expect(screen.getByLabelText('Which battery')).toBeTruthy();
});

it('says one number of LEDs for the blade of a saber, the maker’s', () => {
  render(<SaberWizard open onClose={() => {}} />);
  press(/^89sabers V3.9-BT$/);
  press(/^Change the blade/);
  const usual = screen.getByRole('button', { name: /128 LEDs on your saber/ });
  expect(screen.queryByRole('button', { name: /144 LEDs/ })).toBeNull();
  // Another length and back again: still the number that fits the saber.
  press(/88 LEDs/);
  expect(screen.getByTestId('setup-blade').textContent).toBe('24 inch blade, 88 LEDs, 7/8 inch thick');
  fireEvent.click(usual);
  press(/^Continue/);
  press(/^Sith/);
  press(/^Create saber|^Continue/);
  press(/^Create saber/);
  expect(useBladeStore.getState().config.ledCount).toBe(128);
  expect(useSaberProfileStore.getState().getActiveProfile()).toMatchObject({ hardwareProfileId: '89sabers-v3.9-bt', blade: { inches: 36 }, bladeLeds: 128 });
});

it('leaves the saber alone when it is skipped after all', () => {
  render(<SaberWizard open onClose={() => {}} />);
  press(/^89sabers V3.9$/);
  press(/^Continue/);
  press(/^Back/);
  press(/^Skip for now/);
  press(/^Jedi/);
  press(/^Continue/);
  press(/^Create saber/);
  expect(useSaberProfileStore.getState().profiles).toHaveLength(0);
});
