'use client';

import { useCallback, useEffect, useRef, type PointerEvent } from 'react';
import { Hand } from '@/lib/blade/hand';
import { useBladeStore } from '@/stores/bladeStore';

type Motion = ReturnType<typeof useBladeStore.getState>['motionSim'];

/**
 * One hand for the saber on screen, for a view that turns the saber itself.
 * Moving it goes through the motion settings, so the picture, the sound and
 * the graphs follow. Letting go puts the settings back as they were.
 */
export function useHand(): { hand: Hand; take: (x: number, y: number) => void; update: (ms: number) => void } {
  const hand = useRef<Hand>();
  hand.current ??= new Hand();
  const before = useRef<Motion | null>(null);

  const putBack = useCallback(() => {
    if (before.current) useBladeStore.getState().setMotionSim(before.current);
    before.current = null;
  }, []);
  useEffect(() => putBack, [putBack]);

  const take = useCallback((x: number, y: number) => {
    before.current ??= useBladeStore.getState().motionSim;
    hand.current!.take(x, y);
  }, []);
  const update = useCallback((ms: number) => {
    const rest = before.current;
    if (!rest) return;
    const h = hand.current!;
    h.update(ms);
    if (!h.moving) return putBack();
    const { motionSim, setMotionSim } = useBladeStore.getState();
    const swing = Math.round(h.swing * 100);
    const angle = Math.round(Math.max(0, Math.min(100, rest.angle + h.tilt / 1.8)));
    if (swing !== motionSim.swing || angle !== motionSim.angle) setMotionSim({ swing, angle });
  }, [putBack]);

  return { hand: hand.current, take, update };
}

/** Swinging by dragging, for a flat picture of the blade. Spread the result on it. */
export function useSwingByDrag() {
  const { hand, take, update } = useHand();
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const run = useCallback(() => {
    if (frame.current) return;
    let last = performance.now();
    const step = (now: number) => {
      update(now - last);
      last = now;
      frame.current = hand.moving ? requestAnimationFrame(step) : 0;
    };
    frame.current = requestAnimationFrame(step);
  }, [hand, update]);

  const letGo = useCallback(() => hand.letGo(), [hand]);
  return {
    onPointerDown: useCallback((e: PointerEvent<Element>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      take(e.clientX, e.clientY);
      run();
    }, [take, run]),
    onPointerMove: useCallback((e: PointerEvent<Element>) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) hand.move(e.clientX, e.clientY);
    }, [hand]),
    onPointerUp: letGo,
    onPointerCancel: letGo,
  };
}
