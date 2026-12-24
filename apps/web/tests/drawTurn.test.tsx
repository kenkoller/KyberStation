// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useDrawTurn } from '@/components/gallery/useDrawTurn';

let frames: Array<() => void> = [];
const nextFrame = () => act(() => frames.splice(0).forEach((run) => run()));

beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run));
});
afterEach(() => {
  cleanup();
  for (let i = 0; i < 5; i++) nextFrame();
  vi.unstubAllGlobals();
});

function Card({ name, inView }: { name: string; inView: boolean }) {
  return useDrawTurn(inView) ? <i>{name}</i> : null;
}
const drawn = () => document.body.textContent;

it('draws one card per frame, and never one that is gone again', () => {
  const page = (inView: boolean) => (
    <>
      <Card name="a" inView />
      <Card name="b" inView={inView} />
      <Card name="c" inView />
    </>
  );
  const view = render(page(true));
  expect(drawn()).toBe('');
  nextFrame();
  expect(drawn()).toBe('a');

  view.rerender(page(false));
  nextFrame();
  expect(drawn()).toBe('ac');
  nextFrame();
  expect(drawn()).toBe('ac');

  view.rerender(page(true));
  nextFrame();
  expect(drawn()).toBe('abc');
  view.rerender(page(false));
  expect(drawn()).toBe('abc');
});
