'use client';
import { useEffect, useRef, useState } from 'react';
import type { LookEffect } from '@kyberstation/codegen';
import { lookTryout, type LookMove } from '@/lib/effectLooks';
import { useBladeStore } from '@/stores/bladeStore';

export interface EffectHandlers {
  triggerEffect?: (type: string) => void;
  releaseEffect?: (type: string) => void;
}

/** Plays the chosen look of an effect on the preview blade, then puts the motion back. */
export function useLookTryout({ triggerEffect, releaseEffect }: EffectHandlers) {
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const undo = useRef<(() => void) | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const finish = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    undo.current?.();
    undo.current = null;
  };
  useEffect(() => finish, []);

  /** `wait` ms before it starts. */
  const play = (effect: LookEffect, wait = 0) => {
    finish();
    const { isOn, config, motionSim, setMotionSim } = useBladeStore.getState();
    if (!isOn) return setNote('Turn the blade on first, then try it.');
    setNote(null);
    const { hits, releaseAt, moves, ms } = lookTryout(config, effect);
    const at = (time: number, run: () => void) => {
      if (wait + time <= 0) run();
      else timers.current.push(setTimeout(run, wait + time));
    };
    let holding = false;
    undo.current = () => {
      if (holding) releaseEffect?.(effect);
      const back: LookMove = {};
      for (const { move } of moves) {
        for (const key of Object.keys(move) as Array<keyof LookMove>) back[key] = motionSim[key];
      }
      if (moves.length > 0) setMotionSim(back);
    };
    for (const { at: time, move } of moves) at(time, () => setMotionSim(move));
    for (const time of hits) {
      at(time, () => {
        holding = releaseAt !== undefined;
        triggerEffect?.(effect);
      });
    }
    at(ms + 1, finish);
  };
  return { play, note };
}
