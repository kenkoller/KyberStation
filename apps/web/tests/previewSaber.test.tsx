// @vitest-environment jsdom
// The hilt, tube and width of the saber in the preview: chosen on the Hardware
// page on every screen, remembered, and never part of a design.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HardwarePanel } from '@/components/editor/HardwarePanel';
import type { BladeTopology } from '@kyberstation/engine';
import { readPreviewSaber, USUAL_SABER } from '@/lib/blade/previewSaber';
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

it('a flat blade gets an outline and a cover, which stay out of the design', async () => {
  localStorage.clear();
  const before = JSON.stringify(useBladeStore.getState().config);
  render(<HardwarePanel />);
  expect(screen.queryByRole('group', { name: 'Cover on the blade' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Shape of the tube'), { target: { value: 'sword' } });
  // A round tube's settings make no sense here.
  expect(screen.queryByLabelText('Tip')).toBeNull();
  expect(screen.queryByLabelText('How much of the width is covered')).toBeNull();
  const press = (group: string, name: RegExp) => fireEvent.click(within(screen.getByRole('group', { name: group })).getByRole('button', { name }));
  press('Outline of the blade', /katana/);
  press('Cover on the blade', /^Covered back/);
  press('Color of the cover', /Silver/);
  fireEvent.change(screen.getByLabelText('How much of the width is covered'), { target: { value: '50' } });
  expect(JSON.stringify(useBladeStore.getState().config)).toBe(before);

  vi.resetModules();
  const { usePreviewSaberStore } = await import('@/stores/previewSaberStore');
  expect(usePreviewSaberStore.getState()).toMatchObject({ shape: 'sword', outline: 'curved', cover: 'back', coverAmount: 0.5, coverColor: 'silver' });
});

it('another cover starts at its usual size', () => {
  render(<HardwarePanel />);
  fireEvent.change(screen.getByLabelText('Shape of the tube'), { target: { value: 'sword' } });
  const cover = screen.getByRole('group', { name: 'Cover on the blade' });
  fireEvent.click(within(cover).getByRole('button', { name: /^Covered near the hilt/ }));
  expect(screen.getByLabelText<HTMLInputElement>('How far up the blade it goes').value).toBe('15');
  fireEvent.click(within(cover).getByRole('button', { name: /^Covered middle/ }));
  expect(screen.getByLabelText<HTMLInputElement>('How much of the width is covered').value).toBe('80');
});

it('covers that are no longer offered fall back, and a size stays within its cover', () => {
  expect(readPreviewSaber({ shape: 'sword', outline: 'zigzag', cover: 'gone', coverAmount: 'big', coverColor: 7 }))
    .toMatchObject({ shape: 'sword', outline: 'slant', cover: 'none', coverColor: 'black' });
  expect(readPreviewSaber({ cover: 'base', coverAmount: 3 }).coverAmount).toBe(0.5);
  expect(readPreviewSaber({ cover: 'base', coverAmount: Number.NaN }).coverAmount).toBe(0.15);
  // Sabers saved before there were covers.
  expect(readPreviewSaber({ shape: 'sword' })).toMatchObject({ outline: 'slant', cover: 'none' });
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
