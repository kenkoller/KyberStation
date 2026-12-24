'use client';

import { useEffect, useState } from 'react';

const waiting = new Set<() => void>();
let running = false;

function drawNext() {
  const [next] = waiting;
  running = next !== undefined;
  if (!next) return;
  waiting.delete(next);
  next();
  requestAnimationFrame(drawNext);
}

/**
 * True once a card may draw its blade. One card gets its turn per frame, and
 * cards scrolled past before theirs are skipped, so fast scrolling stays smooth.
 */
export function useDrawTurn(inView: boolean): boolean {
  const [mayDraw, setMayDraw] = useState(false);
  useEffect(() => {
    if (!inView || mayDraw) return;
    const draw = () => setMayDraw(true);
    waiting.add(draw);
    if (!running) {
      running = true;
      requestAnimationFrame(drawNext);
    }
    return () => {
      waiting.delete(draw);
    };
  }, [inView, mayDraw]);
  return mayDraw;
}
