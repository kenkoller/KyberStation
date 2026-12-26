import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react';

const MOVES: Record<string, (at: number, last: number) => number> = {
  ArrowDown: (at, last) => Math.min(at + 1, last),
  ArrowUp: (at) => Math.max(at - 1, 0),
  Home: () => 0,
  End: (_, last) => last,
};

/**
 * Makes a list one stop for Tab, on the row that is chosen now. The arrow keys,
 * Home and End go through the rest. `chosen` says which of the rows it is.
 */
export function useOneStop<T extends HTMLElement>(rowsOf: string, chosen: string): {
  ref: RefObject<T>;
  onKeyDown: (e: KeyboardEvent<T>) => void;
} {
  const ref = useRef<T>(null);
  const rows = () => [...(ref.current?.querySelectorAll<HTMLElement>(rowsOf) ?? [])];

  // After each render, because rows come and go.
  useEffect(() => {
    const all = rows();
    const stop = all.find((row) => row.matches(chosen)) ?? all[0];
    for (const row of all) row.tabIndex = row === stop ? 0 : -1;
  });

  const onKeyDown = (e: KeyboardEvent<T>) => {
    const to = MOVES[e.key];
    if (!to || e.defaultPrevented) return;
    const all = rows();
    const at = all.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    e.preventDefault();
    e.stopPropagation();
    all[to(at, all.length - 1)]?.focus();
  };

  return { ref, onKeyDown };
}
