// @vitest-environment jsdom
// Turning the hilt in 3D: with a drag, with the keyboard, and never by itself.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HiltTurntable } from '@/components/editor/hilt/HiltTurntable';
import { getAssembly } from '@/lib/hilts';

const stage = vi.hoisted(() => ({ show: vi.fn(), light: vi.fn(), turn: vi.fn(), resize: vi.fn(), dispose: vi.fn() }));
vi.mock('@/components/editor/blade3d/HiltStage', () => ({ HiltStage: class { constructor() { return stage; } } }));

const hilt = getAssembly('meridian')!;
const last = () => stage.turn.mock.calls.at(-1) as [number, number];

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  HTMLElement.prototype.setPointerCapture = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('turns with the arrow keys, and Home puts it back', () => {
  render(<HiltTurntable hilt={hilt} name="Meridian" crystal={null} />);
  const start = last();
  const box = screen.getByRole('group', { name: /Meridian hilt in 3D/ });
  expect(box.tabIndex).toBe(0);
  fireEvent.keyDown(box, { key: 'ArrowRight' });
  expect(last()[0]).toBeGreaterThan(start[0]);
  fireEvent.keyDown(box, { key: 'ArrowDown' });
  expect(last()[1]).toBeGreaterThan(start[1]);
  fireEvent.keyDown(box, { key: 'Home' });
  expect(last()).toEqual(start);
});

it('turns with a drag, but not when the pointer only passes over', () => {
  render(<HiltTurntable hilt={hilt} name="Meridian" crystal={null} />);
  const box = screen.getByRole('group');
  const before = stage.turn.mock.calls.length;
  const move = (buttons: number) => {
    const e = new MouseEvent('pointermove', { bubbles: true, buttons });
    Object.defineProperties(e, { movementX: { value: 40 }, movementY: { value: 0 } });
    fireEvent(box, e);
  };
  move(0);
  expect(stage.turn.mock.calls).toHaveLength(before);
  move(1);
  expect(stage.turn.mock.calls).toHaveLength(before + 1);
});

it('follows the hilt and its crystal, and cleans up', () => {
  const blue = { r: 0, g: 0, b: 255 };
  const { rerender, unmount } = render(<HiltTurntable hilt={hilt} name="Meridian" crystal={blue} />);
  expect(stage.show).toHaveBeenLastCalledWith(hilt);
  const other = getAssembly('lantern')!;
  rerender(<HiltTurntable hilt={other} name="Lantern" crystal={blue} />);
  expect(stage.show).toHaveBeenLastCalledWith(other);
  expect(stage.light.mock.invocationCallOrder.at(-1)!).toBeGreaterThan(stage.show.mock.invocationCallOrder.at(-1)!);
  expect(stage.light).toHaveBeenLastCalledWith(blue);
  unmount();
  expect(stage.dispose).toHaveBeenCalledTimes(1);
});
