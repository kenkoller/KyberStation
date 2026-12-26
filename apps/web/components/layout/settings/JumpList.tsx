'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';

export interface Jump {
  id: string;
  title: string;
}

/** How far below the top a heading may be to count as the one being read. */
const READING_LINE = 48;

/** The part being read inside `box`, and a way to go to another one. */
export function useJumps(box: RefObject<HTMLElement>, jumps: readonly Jump[], isOpen: boolean) {
  const [current, setCurrent] = useState(jumps[0]?.id);
  // The last parts can't reach the top. Whoever asks for one still sees it marked.
  const asked = useRef<string | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!isOpen || !el) return;
    const look = () => {
      const top = el.getBoundingClientRect().top;
      const passed = jumps.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) - top <= READING_LINE);
      const atEnd = el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      setCurrent(asked.current ?? (atEnd ? jumps : passed).at(-1)?.id ?? jumps[0]?.id);
    };
    const byHand = () => { asked.current = null; };
    el.addEventListener('scroll', look, { passive: true });
    const hands = ['wheel', 'touchmove', 'keydown', 'pointerdown'];
    hands.forEach((type) => el.addEventListener(type, byHand, { passive: true }));
    look();
    return () => {
      el.removeEventListener('scroll', look);
      hands.forEach((type) => el.removeEventListener(type, byHand));
    };
  }, [box, jumps, isOpen]);

  const go = (id: string) => {
    asked.current = id;
    setCurrent(id);
    const part = document.getElementById(id);
    part?.scrollIntoView({ block: 'start' });
    // The next Tab goes on from there.
    part?.focus({ preventScroll: true });
  };
  return { current, go };
}

/** On the left on wide screens, a row on top on a phone. */
export function JumpList({ jumps, current, go }: { jumps: readonly Jump[]; current: string | undefined; go: (id: string) => void }) {
  return (
    <nav
      aria-label="Parts of the settings"
      data-help="settings-parts"
      className="flex w-44 shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-border-subtle p-3 phone:w-auto phone:flex-row phone:overflow-x-auto phone:border-b phone:border-r-0 phone:px-4 phone:py-2"
    >
      {jumps.map(({ id, title }) => (
        <button
          key={id}
          type="button"
          aria-current={id === current ? 'true' : undefined}
          onClick={() => go(id)}
          className={`min-h-[32px] shrink-0 whitespace-nowrap rounded-interactive px-2.5 text-left text-ui-sm transition-colors phone:min-h-[44px] ${
            id === current ? 'bg-accent-dim font-medium text-accent' : 'text-text-secondary hover:bg-bg-surface hover:text-text-primary'
          }`}
        >
          {title}
        </button>
      ))}
    </nav>
  );
}
