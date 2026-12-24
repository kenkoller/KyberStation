// @vitest-environment jsdom
// The hilt, tube and width of the saber in the preview: chosen on the Hardware
// page on every screen, remembered, and never part of a design.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { HardwarePanel } from '@/components/editor/HardwarePanel';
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
  expect(usePreviewSaberStore.getState()).toMatchObject({ hilt: 'minimal', tube: 'medium', width: 0.75 });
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

  const copy = sabers.importProfile(sabers.exportProfile(first.id)!);
  expect(copy?.preview).toMatchObject({ tip: 'pointed', showTube: true });
});
