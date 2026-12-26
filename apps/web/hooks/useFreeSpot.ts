import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { CONTROL } from '@/lib/help/explain';

const LOOK_AGAIN_MS = 250;
const EDGE = 8;
const STEP = 8;

interface Box { left: number; top: number; right: number; bottom: number }

const overlap = (a: Box, b: Box): number =>
  Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/**
 * Where a bar of this size covers the fewest of `controls`, and after that the
 * least of `box`. As low as it can be, and rather on the right.
 */
export function freeSpot(bar: { width: number; height: number }, screen: { width: number; height: number }, controls: readonly Box[], box: Box): { left: number; top: number } {
  const lefts = [screen.width - bar.width - EDGE, (screen.width - bar.width) / 2, EDGE].map((left) => Math.max(EDGE, left));
  const cost = (left: number, top: number) => {
    const here = { left, top, right: left + bar.width, bottom: top + bar.height };
    return controls.filter((c) => overlap(here, c) > 0).length * 1e7 + overlap(here, box);
  };
  let best = { left: lefts[0]!, top: screen.height - bar.height - EDGE };
  let least = cost(best.left, best.top);
  for (let top = best.top; top >= EDGE; top -= STEP) {
    for (const left of lefts) {
      const now = cost(left, top);
      if (now < least) [best, least] = [{ left, top }, now];
    }
  }
  return best;
}

/** What scrolls `el` inside `within`, if anything does. */
function scrollerOf(el: Element, within: Element): HTMLElement | null {
  for (let at = el.parentElement; at && within.contains(at); at = at.parentElement) {
    if (at.scrollHeight > at.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  }
  return null;
}

/**
 * Keeps a floating bar off the buttons of an open window. What scrolls can be
 * scrolled out from under it, so that gets some room at its end instead.
 * Undefined while no window is open: the bar then stays at its usual place.
 */
export function useFreeSpot(bar: RefObject<HTMLElement>): CSSProperties | undefined {
  const [spot, setSpot] = useState<{ left: number; top: number }>();
  useEffect(() => {
    let last: HTMLElement | undefined;
    const roomy = new Map<HTMLElement, string>();
    const giveBack = () => {
      for (const [el, before] of roomy) el.style.paddingBottom = before;
      roomy.clear();
    };
    const look = () => {
      const open = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')]
        .filter((d) => d.getClientRects().length > 0 && !d.closest('[inert], [aria-hidden="true"]')).at(-1);
      if (open !== last) giveBack();
      last = open;
      if (!open || !bar.current) return setSpot(undefined);

      const screen = { width: window.innerWidth, height: window.innerHeight };
      const size = bar.current.getBoundingClientRect();
      const whole = open.getBoundingClientRect();
      // Some windows are the dark layer around them.
      const box = whole.width >= screen.width && open.firstElementChild ? open.firstElementChild.getBoundingClientRect() : whole;
      const scrollers = new Set<HTMLElement>();
      const fixed = [...open.querySelectorAll(CONTROL)].filter((c) => {
        const scroller = scrollerOf(c, open);
        if (scroller) scrollers.add(scroller);
        return !scroller;
      }).map((c) => c.getBoundingClientRect()).filter((r) => r.width > 0);
      const next = freeSpot(size, screen, fixed, box);
      setSpot((now) => (now && now.left === next.left && now.top === next.top ? now : next));

      const covers = { ...next, right: next.left + size.width, bottom: next.top + size.height };
      for (const el of scrollers) {
        const its = el.getBoundingClientRect();
        if (roomy.has(el) || overlap(covers, its) === 0) continue;
        roomy.set(el, el.style.paddingBottom);
        el.style.paddingBottom = `${Math.ceil(its.bottom - covers.top + EDGE)}px`;
      }
    };
    look();
    // Windows open, close and change in many ways, and Help is on for moments.
    const timer = setInterval(look, LOOK_AGAIN_MS);
    window.addEventListener('resize', look);
    return () => {
      clearInterval(timer);
      window.removeEventListener('resize', look);
      giveBack();
    };
  }, [bar]);
  return spot && { ...spot, right: 'auto', bottom: 'auto' };
}
