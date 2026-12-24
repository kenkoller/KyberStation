// @vitest-environment jsdom
import { createRef } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/hooks/useAnimationFrame', () => ({ useAnimationFrame: () => {} }));
vi.mock('@/components/hilt/HiltRenderer', () => ({ HiltRenderer: () => null }));

import { SimpleStage } from '@/components/simple/SimpleStage';
import { useBladeStore } from '@/stores/bladeStore';

// jsdom has no pointer events of its own.
window.PointerEvent = MouseEvent as never;
const motion = () => useBladeStore.getState().motionSim;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
  useBladeStore.getState().setMotionSim({ swing: 0, angle: 50 });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const stage = () => {
  render(<SimpleStage engineRef={createRef() as never} />);
  const canvas = screen.getAllByRole('img').at(-1)!;
  let held = false;
  canvas.setPointerCapture = () => { held = true; };
  canvas.hasPointerCapture = () => held;
  return canvas;
};

it('moving the mouse over the blade does nothing', () => {
  const canvas = stage();
  fireEvent.pointerMove(canvas, { clientX: 10, clientY: 10 });
  fireEvent.pointerMove(canvas, { clientX: 300, clientY: 90 });
  vi.advanceTimersByTime(200);
  expect(motion()).toMatchObject({ swing: 0, angle: 50 });
});

it.each([['up', 0, -80, 'more'], ['sideways', 80, 0, 'same']])('dragging %s swings the blade, and letting go puts it back', (_, x, y, angle) => {
  const canvas = stage();
  fireEvent.pointerDown(canvas, { clientX: 0, clientY: 0, button: 0 });
  fireEvent.pointerMove(canvas, { clientX: x, clientY: y });
  vi.advanceTimersByTime(100);
  expect(motion().swing).toBeGreaterThan(10);
  if (angle === 'more') expect(motion().angle).toBeGreaterThan(55);
  else expect(motion().angle).toBe(50);
  fireEvent.pointerUp(canvas);
  vi.advanceTimersByTime(3000);
  expect(motion()).toMatchObject({ swing: 0, angle: 50 });
});
