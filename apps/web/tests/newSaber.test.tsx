// @vitest-environment jsdom
// A second saber is set up as fully as the first one is in the wizard.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SaberProfileManager } from '@/components/editor/SaberProfileManager';
import { knownSaber, setUpSaber } from '@/lib/saberPaths';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

afterEach(cleanup);

it('"+ New Saber" asks which saber it is, and sets it up', () => {
  setUpSaber('89sabers-v3.9-bt');
  render(<SaberProfileManager />);
  fireEvent.click(screen.getByRole('button', { name: '+ New Saber' }));
  expect(screen.getByLabelText('Board')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Which saber is it?'), { target: { value: 'xenopixel' } });
  // The saber says which board it has.
  expect(screen.queryByLabelText('Board')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Create' }));

  const { profiles, getActiveProfile } = useSaberProfileStore.getState();
  expect(profiles).toHaveLength(2);
  expect(knownSaber(getActiveProfile())).toBe('xenopixel');
  expect(knownSaber(profiles[0])).toBe('89sabers-v3.9-bt');
});
