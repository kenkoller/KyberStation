// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTimelinePlayback } from '@/hooks/useTimelinePlayback';
import { useActiveEffectsStore } from '@/stores/activeEffectsStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useTimelineStore } from '@/stores/timelineStore';

let frame: FrameRequestCallback | null = null;
let now = 0;
const play = (seconds: number) =>
  act(() => {
    for (const end = now + seconds * 1000; now < end; now += 20) {
      const next = frame;
      frame = null;
      next?.(now);
    }
  });

describe('Timeline playback', () => {
  const [toggle, trigger, release] = [vi.fn(), vi.fn(), vi.fn()];
  beforeEach(() => {
    now = 0;
    vi.clearAllMocks();
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      frame = cb;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {
      frame = null;
    });
    useBladeStore.setState({ isOn: true });
    useTimelineStore.setState({ events: [], currentTime: 0, isPlaying: false, loop: false, duration: 5, playbackSpeed: 1 });
    useActiveEffectsStore.getState().clear();
    renderHook(() => useTimelinePlayback(toggle, trigger, release));
  });
  afterEach(() => {
    act(() => useTimelineStore.setState({ isPlaying: false }));
    vi.unstubAllGlobals();
  });
  const start = (type: 'lockup' | 'clash' | 'blast', at: number, held: number) =>
    act(() => {
      const store = useTimelineStore.getState();
      store.addEvent(type, at);
      const { id } = useTimelineStore.getState().events.at(-1)!;
      store.updateEventDuration(id, held);
      store.setPlaying(true);
    });

  it('holds a lockup for as long as the event says', () => {
    start('lockup', 0.5, 1);
    play(1);
    expect(trigger).toHaveBeenCalledWith('lockup', undefined);
    expect(release).not.toHaveBeenCalled();
    expect(useActiveEffectsStore.getState().active.has('lockup')).toBe(true);
    play(0.7);
    expect(release).toHaveBeenCalledWith('lockup');
    expect(useActiveEffectsStore.getState().active.has('lockup')).toBe(false);
  });

  it('lets go when playback stops', () => {
    start('lockup', 0, 4);
    play(0.5);
    act(() => useTimelineStore.getState().setPlaying(false));
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('a clash hits as hard as its slider says, and nothing is released after a blast', () => {
    start('clash', 0, 0.5);
    start('blast', 0.1, 0.5);
    act(() => useTimelineStore.getState().updateEventIntensity(useTimelineStore.getState().events[0].id, 0));
    play(2);
    expect(trigger).toHaveBeenCalledWith('clash', { strength: 2 });
    expect(trigger).toHaveBeenCalledWith('blast', undefined);
    expect(release).not.toHaveBeenCalled();
  });
});
