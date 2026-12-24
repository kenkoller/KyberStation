// @vitest-environment jsdom
// The hilt, tube and width of the saber in the preview: chosen on the Hardware
// page on every screen, remembered, and never part of a design.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HardwarePanel } from '@/components/editor/HardwarePanel';
import type { BladeTopology } from '@kyberstation/engine';
import { USUAL_SABER } from '@/lib/blade/previewSaber';
import { hiltIdFor } from '@/lib/blade/saberPicture';
import { useBladeStore } from '@/stores/bladeStore';

afterEach(cleanup);

it('is remembered and leaves the design alone', async () => {
  const before = JSON.stringify(useBladeStore.getState().config);
  render(<HardwarePanel />);
  fireEvent.change(screen.getByLabelText('Hilt'), { target: { value: 'negotiator-svg' } });
  fireEvent.change(screen.getByLabelText('Tube'), { target: { value: 'trans-white' } });
  fireEvent.change(screen.getByLabelText('Blade width'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Tip'), { target: { value: 'bullet' } });
  fireEvent.click(screen.getByLabelText('Show the plastic tube while the blade is off'));
  expect(JSON.stringify(useBladeStore.getState().config)).toBe(before);

  vi.resetModules();
  const { usePreviewSaberStore } = await import('@/stores/previewSaberStore');
  expect(usePreviewSaberStore.getState()).toMatchObject({ hilt: 'negotiator-svg', tube: 'trans-white', width: 1, tip: 'bullet', showTube: true });
});

it('falls back to the usual ones when the saved choice is gone', async () => {
  localStorage.setItem('kyberstation-preview-saber', '{"hilt":"gone","tube":4,"width":0.75}');
  vi.resetModules();
  const { usePreviewSaberStore } = await import('@/stores/previewSaberStore');
  expect(usePreviewSaberStore.getState()).toMatchObject({ hilt: USUAL_SABER.hilt, tube: 'medium', width: 0.75 });
});

it('saves a hilt only once it is picked, and leaves one that was saved before alone', async () => {
  const saved = () => JSON.parse(localStorage.getItem('kyberstation-preview-saber')!);
  const fresh = async () => {
    vi.resetModules();
    return (await import('@/stores/previewSaberStore')).usePreviewSaberStore;
  };
  localStorage.clear();
  let store = await fresh();
  store.getState().change({ width: 1 });
  expect(saved()).toMatchObject({ width: 1 });
  expect(saved()).not.toHaveProperty('hilt');
  store.getState().change({ hilt: 'minimal' });
  expect(saved().hilt).toBe('minimal');
  // Minimal was the usual hilt until 0.25, and saved with every other choice.
  store = await fresh();
  expect(store.getState().hilt).toBe('minimal');
});

it('gives a staff or a crossguard saber a hilt that fits, unless another one was picked', () => {
  const on = (hilt: string, presetId: string) => hiltIdFor(hilt, { presetId } as BladeTopology);
  for (const usual of [USUAL_SABER.hilt, 'minimal']) {
    expect([on(usual, 'staff'), on(usual, 'crossguard'), on(usual, 'single')]).toEqual(['zabrak-staff', 'ren-vent', usual]);
  }
  expect(on('windu', 'staff')).toBe('windu');
});

it('belongs to the saber in use, and comes back with it', async () => {
  localStorage.clear();
  vi.resetModules();
  const { useSaberProfileStore } = await import('@/stores/saberProfileStore');
  const { usePreviewSaberStore } = await import('@/stores/previewSaberStore');
  const sabers = useSaberProfileStore.getState();
  const first = sabers.createProfile('First');
  const second = sabers.createProfile('Second');
  usePreviewSaberStore.getState().change({ tip: 'pointed', showTube: true });
  sabers.switchProfile(second.id);
  usePreviewSaberStore.getState().change({ tip: 'round', showTube: false });
  sabers.switchProfile(first.id);
  expect(usePreviewSaberStore.getState()).toMatchObject({ tip: 'pointed', showTube: true });

  // The second one was saved without a hilt, because nobody picked one for it.
  usePreviewSaberStore.getState().change({ hilt: 'windu' });
  sabers.switchProfile(second.id);
  expect(usePreviewSaberStore.getState().hilt).toBe(USUAL_SABER.hilt);
  sabers.switchProfile(first.id);
  expect(usePreviewSaberStore.getState().hilt).toBe('windu');

  const copy = sabers.importProfile(sabers.exportProfile(first.id)!);
  expect(copy?.preview).toMatchObject({ tip: 'pointed', showTube: true });
});
