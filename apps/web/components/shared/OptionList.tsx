'use client';

import { useEffect, useRef, type ComponentPropsWithoutRef, type KeyboardEvent } from 'react';

const MOVES: Record<string, (at: number, last: number) => number> = {
  ArrowDown: (at, last) => Math.min(at + 1, last),
  ArrowUp: (at) => Math.max(at - 1, 0),
  Home: () => 0,
  End: (_, last) => last,
};

/**
 * A list to pick one row from. Tab stops at it once, on the chosen row; the
 * arrow keys, Home and End go through the rows. The rows are `role="option"`
 * and choose themselves on Enter or Space.
 */
export function OptionList({ onKeyDown, ...props }: Omit<ComponentPropsWithoutRef<'ul'>, 'role'>) {
  const ref = useRef<HTMLUListElement>(null);
  const rows = () => [...(ref.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];

  // After each render, because rows come and go with the filter.
  useEffect(() => {
    const all = rows();
    const stop = all.find((row) => row.getAttribute('aria-selected') === 'true') ?? all[0];
    for (const row of all) row.tabIndex = row === stop ? 0 : -1;
  });

  const move = (e: KeyboardEvent<HTMLUListElement>) => {
    onKeyDown?.(e);
    const to = MOVES[e.key];
    if (!to || e.defaultPrevented) return;
    const all = rows();
    const at = all.indexOf(e.target as HTMLElement);
    if (at < 0) return;
    e.preventDefault();
    e.stopPropagation();
    all[to(at, all.length - 1)]?.focus();
  };

  return <ul {...props} ref={ref} role="listbox" onKeyDown={move} />;
}
