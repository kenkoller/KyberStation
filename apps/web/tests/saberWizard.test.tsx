// @vitest-environment jsdom
// The wizard makes a new blade. Nothing of the blade that was open may drive it.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { generateStyleCode } from '@kyberstation/codegen';
import { SaberWizard } from '@/components/onboarding/SaberWizard';
import { DEFAULT_CONFIG, useBladeStore } from '@/stores/bladeStore';

beforeEach(() => localStorage.clear());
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
