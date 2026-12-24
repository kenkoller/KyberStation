// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ALL_PRESETS } from '@kyberstation/presets';

window.PointerEvent = MouseEvent as never; // jsdom has none
const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/lib/uiSounds', () => ({ playUISound: () => {} }));
const calls = vi.hoisted(() => [] as string[]);
vi.mock('@/components/gallery/bladeDemo', async (original) => {
  const real = await original<typeof import('@/components/gallery/bladeDemo')>();
  class Watched extends real.BladeDemo {
    override press(a: Parameters<InstanceType<typeof real.BladeDemo>['press']>[0]) { calls.push(`press ${a.id}`); super.press(a); }
    override letGo(a: Parameters<InstanceType<typeof real.BladeDemo>['letGo']>[0]) { calls.push(`let go ${a.id}`); super.letGo(a); }
  }
  return { ...real, BladeDemo: Watched };
});

import { GalleryDetailModal } from '@/components/gallery/GalleryDetailModal';
import { readWorkingDesign } from '@/hooks/useDesignAutosave';

const preset = ALL_PRESETS.find((p) => p.id === 'coded-star-collapse')!;
const tryOut = () => within(screen.getByTestId('gallery-try-out'));
const button = (name: string) => tryOut().getByRole('button', { name });

beforeEach(() => {
  calls.length = 0;
  push.mockClear();
  localStorage.clear();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  render(<GalleryDetailModal preset={preset} onClose={() => {}} />);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('turns the blade off and on', () => {
  fireEvent.click(button('Retract'));
  fireEvent.click(button('Ignite'));
  expect(button('Retract')).toBeTruthy();
});

it('an effect lights the blade when it is off', () => {
  fireEvent.click(button('Retract'));
  fireEvent.click(button('Force'));
  expect(calls).toEqual(['press force']);
  expect(button('Retract')).toBeTruthy();
});

it('holds with the mouse, a finger or the keyboard', () => {
  fireEvent.pointerDown(button('Lockup'));
  expect(calls).toEqual(['press lockup']);
  fireEvent.pointerUp(button('Lockup'));
  fireEvent.pointerLeave(button('Lockup'));
  expect(calls).toEqual(['press lockup', 'let go lockup']);

  fireEvent.keyDown(button('Drag'), { key: ' ' });
  fireEvent.keyDown(button('Drag'), { key: ' ', repeat: true });
  fireEvent.keyUp(button('Drag'), { key: ' ' });
  expect(calls.slice(2)).toEqual(['press drag', 'let go drag']);
});

it('a click without a press, as a screen reader sends, plays it briefly', () => {
  fireEvent.click(button('Melt'), { detail: 0 });
  expect(calls).toEqual(['press melt', 'let go melt']);
});

it('opening it in the editor keeps it for a page load on the way', () => {
  fireEvent.click(screen.getByTestId('gallery-detail-open'));
  expect(push).toHaveBeenCalledWith('/editor');
  expect(readWorkingDesign()?.name).toBe(preset.config.name);
});
