// @vitest-environment jsdom
// The wizard makes a new blade. Nothing of the blade that was open may drive it.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { generateStyleCode } from '@kyberstation/codegen';
import { SaberWizard } from '@/components/onboarding/SaberWizard';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

beforeEach(() => {
  localStorage.clear();
  useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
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
  // Nothing picked yet, so the only way on is to pick a kind.
  expect(screen.queryByRole('button', { name: /^Continue/ })).toBeNull();
  press(/^Jedi/);
  // A color is picked already: Continue takes it.
  press(/^Continue/);
  press(/^Classic/);
  press(/^Create saber/);

  const { config } = useBladeStore.getState();
  expect(onClose).toHaveBeenCalled();
  expect(config).toMatchObject({ name: 'Wizard Saber', ledCount: 128, propFileId: 'sa22c' });
  expect(config.importedRawCode).toBeUndefined();
  expect(config.phases).toBeUndefined();
  expect(generateStyleCode(config)).not.toContain('StylePtr<Red>');
});

it('keeps the blade and the battery with the saber, and puts the design on that blade', () => {
  render(<SaberWizard open onClose={() => {}} />);
  press(/^89sabers V3.9$/);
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
