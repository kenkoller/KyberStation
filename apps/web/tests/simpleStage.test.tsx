// @vitest-environment jsdom
import { createRef } from 'react';
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/hooks/useAnimationFrame', () => ({ useAnimationFrame: () => {} }));
vi.mock('@/components/hilt/HiltRenderer', () => ({ HiltRenderer: () => null }));

import { SimpleStage } from '@/components/simple/SimpleStage';
import { useBladeStore } from '@/stores/bladeStore';

// jsdom has no pointer events of its own.
window.PointerEvent = MouseEvent as never;

it.each([['up and down', 0, 80], ['sideways', 80, 0]])('dragging %s swings the blade', (_, x, y) => {
  useBladeStore.getState().setMotionSim({ swing: 0 });
  render(<SimpleStage engineRef={createRef() as never} />);
  const canvas = screen.getAllByRole('img').at(-1)!;
  canvas.setPointerCapture = () => {};
  canvas.hasPointerCapture = () => true;
  fireEvent.pointerDown(canvas, { clientX: 0, clientY: 0 });
  fireEvent.pointerMove(canvas, { clientX: x, clientY: y });
  expect(useBladeStore.getState().motionSim.swing).toBeGreaterThan(0);
});
