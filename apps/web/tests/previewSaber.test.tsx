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
  fireEvent.change(screen.getByLabelText('Hilt in the preview'), { target: { value: 'negotiator-svg' } });
  fireEvent.change(screen.getByLabelText('Tube in the preview'), { target: { value: 'trans-white' } });
  fireEvent.change(screen.getByLabelText('Blade width in the preview'), { target: { value: '1' } });
  expect(JSON.stringify(useBladeStore.getState().config)).toBe(before);

  vi.resetModules();
  const { usePreviewSaberStore } = await import('@/stores/previewSaberStore');
  expect(usePreviewSaberStore.getState()).toMatchObject({ hilt: 'negotiator-svg', tube: 'trans-white', width: 1 });
});

it('falls back to the usual ones when the saved choice is gone', async () => {
  localStorage.setItem('kyberstation-preview-saber', '{"hilt":"gone","tube":4,"width":0.75}');
  vi.resetModules();
  const { usePreviewSaberStore } = await import('@/stores/previewSaberStore');
  expect(usePreviewSaberStore.getState()).toMatchObject({ hilt: 'minimal', tube: 'medium', width: 0.75 });
});
