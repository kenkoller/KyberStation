// @vitest-environment jsdom
//
// Global key handlers must leave a key to the control that has focus, and
// undo must not skip an edit that is still inside the history debounce.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useHistoryTracking } from '@/hooks/useHistoryTracking';
import { UndoRedoButtons } from '@/components/layout/UndoRedoButtons';
import { TimelinePanel } from '@/components/editor/TimelinePanel';
import { GradientEditor } from '@/lib/gradient';
import { useBladeStore } from '@/stores/bladeStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useTimelineStore } from '@/stores/timelineStore';

function mount(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.body.firstElementChild as HTMLElement;
}

beforeEach(() => {
  useBladeStore.setState(useBladeStore.getInitialState(), true);
  useHistoryStore.getState().clearHistory();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('Space', () => {
  it.each(['<button>x</button>', '<select></select>', '<a href="#x">x</a>', '<div role="switch"></div>'])(
    'is left to a focused %s',
    (html) => {
      const toggle = vi.fn();
      renderHook(() => useKeyboardShortcuts({ toggle, triggerEffect: vi.fn() }));
      expect(fireEvent.keyDown(mount(html), { code: 'Space', key: ' ' })).toBe(true);
      expect(toggle).not.toHaveBeenCalled();
    },
  );

  it('still ignites the blade from anywhere else', () => {
    const toggle = vi.fn();
    renderHook(() => useKeyboardShortcuts({ toggle, triggerEffect: vi.fn() }));
    fireEvent.keyDown(mount('<div></div>'), { code: 'Space', key: ' ' });
    expect(toggle).toHaveBeenCalledOnce();
  });
});

describe('Backspace', () => {
  it('in the timeline duration field keeps the selected event; elsewhere it deletes it', () => {
    act(() => useTimelineStore.getState().addEvent('clash', 1));
    const before = useTimelineStore.getState().events.length;
    const { container } = render(<TimelinePanel />);
    fireEvent.pointerDown(container.querySelector('[data-event="true"]')!);
    fireEvent.keyDown(container.querySelector('#timeline-duration')!, { key: 'Backspace' });
    expect(useTimelineStore.getState().events).toHaveLength(before);
    // Proves the event really was selected.
    fireEvent.keyDown(document.body, { key: 'Backspace' });
    expect(useTimelineStore.getState().events).toHaveLength(before - 1);
  });

  it('in the gradient position field keeps the selected stop; elsewhere it deletes it', () => {
    const color = (r: number) => ({ r, g: 0, b: 0 });
    const stops = () => useBladeStore.getState().config.gradientStops as unknown[];
    useBladeStore.getState().updateConfig({
      gradientStops: [
        { position: 0, color: color(1) },
        { position: 0.5, color: color(2) },
        { position: 1, color: color(3) },
      ],
    });
    const r = render(<GradientEditor />);
    fireEvent.pointerDown(r.getAllByLabelText(/Drag handle for gradient stop 2/)[0]);
    const field = r.getByLabelText('Stop position percent');
    expect(fireEvent.keyDown(field, { key: 'Backspace' })).toBe(true);
    expect(stops()).toHaveLength(3);
    fireEvent.keyDown(document.body, { key: 'Backspace' });
    expect(stops()).toHaveLength(2);
  });
});

describe('Cmd+Z', () => {
  const ms = () => useBladeStore.getState().config.ignitionMs;
  const edit = (ignitionMs: number) => act(() => useBladeStore.getState().updateConfig({ ignitionMs }));
  const settle = () => act(() => vi.advanceTimersByTime(400));
  const press = (target: Element, init = {}) => {
    let allowed = true;
    act(() => {
      allowed = fireEvent.keyDown(target, { key: 'z', metaKey: true, ...init });
    });
    return allowed;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    renderHook(() => useHistoryTracking());
    render(<UndoRedoButtons />);
  });

  it('is left to a text field but works from a slider', () => {
    edit(777);
    settle();
    const box = document.createElement('div');
    box.innerHTML = '<textarea></textarea><input type="range">';
    document.body.append(box);
    expect(press(box.children[0])).toBe(true);
    expect(ms()).toBe(777);
    expect(press(box.children[1])).toBe(false);
    expect(ms()).not.toBe(777);
  });

  it('right after an edit undoes that edit only, and redo brings it back', () => {
    edit(111);
    settle();
    edit(222);
    settle();
    edit(333);
    act(() => vi.advanceTimersByTime(50));
    press(document.body);
    expect(ms()).toBe(222);
    settle();
    expect(useHistoryStore.getState().canRedo).toBe(true);
    press(document.body, { shiftKey: true });
    expect(ms()).toBe(333);
  });

  it('undoes the very first edit before the debounce has run', () => {
    const initial = ms();
    edit(111);
    press(document.body);
    expect(ms()).toBe(initial);
  });
});
