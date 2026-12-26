import { useEffect, useRef, useState } from 'react';
import type { Reaction } from '@kyberstation/engine';
import { tryout, type Motion } from '@/lib/composition';
import { useBladeStore } from '@/stores/bladeStore';

export interface EffectHandlers {
  triggerEffect?: (type: string) => void;
  releaseEffect?: (type: string) => void;
}

/** Sets a trigger off in the preview, then puts the motion back. */
export function useTryout({ triggerEffect, releaseEffect }: EffectHandlers) {
  const undo = useRef<(() => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const [note, setNote] = useState<string | null>(null);
  const finish = () => {
    clearTimeout(timer.current);
    undo.current?.();
    undo.current = null;
  };
  useEffect(() => finish, []);

  // What was just added isn't on the blade until the preview has its code.
  const soon = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(soon.current), []);

  const setMotion = (motion: Partial<Motion>) => {
    const { motionSim, setMotionSim } = useBladeStore.getState();
    const before = Object.fromEntries(Object.keys(motion).map((k) => [k, motionSim[k as keyof Motion]]));
    setMotionSim(motion);
    return () => setMotionSim(before);
  };

  const play = (r: Pick<Reaction, 'when' | 'amount' | 'while' | 'whileAmount'>) => {
    finish();
    if (!useBladeStore.getState().isOn) return setNote('Turn the blade on first.');
    const how = tryout(r.when, r.amount);
    setNote('note' in how ? how.note : r.when === 'clashes' ? `One hit. It takes ${Math.round(r.amount ?? 3)}.` : null);
    const setup = r.while ? tryout(r.while, r.whileAmount) : null;
    const back: Array<() => void> = [];
    if (setup && 'motion' in setup) back.push(setMotion(setup.motion));
    let ms = setup ? 1500 : 0;
    if ('motion' in how) { back.push(setMotion(how.motion)); ms = Math.max(ms, how.ms); }
    if ('effect' in how) {
      const { effect, holdMs } = how;
      const start = () => {
        triggerEffect?.(effect);
        if (holdMs) back.push(() => releaseEffect?.(effect));
      };
      // The preview's motion glides, so give a condition time to come true.
      if (setup) { const later = setTimeout(start, 700); back.push(() => clearTimeout(later)); } else start();
      ms = Math.max(ms, (holdMs ?? 0) + (setup ? 700 : 0));
    }
    undo.current = () => back.reverse().forEach((f) => f());
    timer.current = setTimeout(finish, ms);
  };
  const move = (motion: Partial<Motion>, ms: number) => {
    finish();
    if (!useBladeStore.getState().isOn) return setNote('Turn the blade on first.');
    setNote(null);
    undo.current = setMotion(motion);
    timer.current = setTimeout(finish, ms);
  };
  const later = (show: () => void) => {
    clearTimeout(soon.current);
    soon.current = setTimeout(show, 250);
  };
  return { play, move, later, note, say: setNote };
}
