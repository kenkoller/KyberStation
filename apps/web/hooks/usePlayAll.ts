'use client';

import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { create } from 'zustand';
import { BladeState, type BladeEngine } from '@kyberstation/engine';
import { PlayAll, playAllSteps, type BladeControls } from '@/lib/playAll';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';

/** What Play all is showing right now, for the words over the blade. */
export const usePlayAllStore = create<{ now: PlayAll['now'] }>(() => ({ now: null }));

const TICK_MS = 30;

/** Plays everything the design does, one after another. It waits while the preview is paused. */
export function usePlayAll(engineRef: RefObject<BladeEngine | null>, controls: BladeControls) {
  const playing = usePlayAllStore((s) => s.now !== null);
  const latest = useRef(controls);
  latest.current = controls;
  const running = useRef<{ show: PlayAll; timer: ReturnType<typeof setInterval> } | null>(null);

  const stop = useCallback(() => {
    if (!running.current) return;
    clearInterval(running.current.timer);
    running.current.show.stop();
    running.current = null;
    usePlayAllStore.setState({ now: null });
  }, []);
  useEffect(() => stop, [stop]);

  const play = useCallback(() => {
    stop();
    const { config, isOn } = useBladeStore.getState();
    useUIStore.getState().setPaused(false);
    const show = new PlayAll(
      playAllSteps(config, isOn),
      {
        toggle: () => latest.current.toggle(),
        trigger: (effect) => latest.current.trigger(effect),
        release: (effect) => latest.current.release(effect),
      },
      () => {
        const state = engineRef.current?.state;
        return state === undefined || state === BladeState.ON || state === BladeState.OFF;
      },
    );
    let before = performance.now();
    const tick = () => {
      const time = performance.now();
      const { animationPaused, timeScale } = useUIStore.getState();
      const dt = Math.min(200, time - before) * timeScale;
      before = time;
      if (animationPaused) return;
      show.step(dt);
      const { now } = show;
      if (!now) stop();
      else if (now.index !== usePlayAllStore.getState().now?.index) usePlayAllStore.setState({ now });
    };
    running.current = { show, timer: setInterval(tick, TICK_MS) };
    usePlayAllStore.setState({ now: show.now });
  }, [engineRef, stop]);

  return { playing, press: playing ? stop : play };
}
