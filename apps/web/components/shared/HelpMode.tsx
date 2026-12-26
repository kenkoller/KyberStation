'use client';

import { useEffect, useRef, useState } from 'react';
import { useFreeSpot } from '@/hooks/useFreeSpot';
import { isTypingTarget } from '@/lib/keyboardTargets';
import { CONTROL, explainAt, TITLED, type Explanation } from '@/lib/help/explain';
import { useHelpStore } from '@/stores/helpStore';
import { HelpBubble, hasKeyboardFocus } from './HelpBubble';

const HOVER_MS = 250;
const LEAVE_MS = 200;

/** The switch and the bar work as always, or nobody could get out. A file field only answers its own button. */
const FREE = '[data-help-free], input[type="file"]';

/** Everything a press sends, so nothing under it moves, opens or takes the focus. */
const PRESS = ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'click', 'dblclick'] as const;

/**
 * Help mode. Pointing at something, tapping it or tabbing to it shows what it
 * is for; pressing the same thing again uses it. Escape leaves. Mounted once
 * per page; the words come from lib/help.
 */
export function HelpMode() {
  const on = useHelpStore((s) => s.on);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyH' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      useHelpStore.getState().setOn(!useHelpStore.getState().on);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return on ? <Helping /> : null;
}

/** What a press does next. Things to read only have nothing to say here. */
function next({ anchor, read }: Shown): string | undefined {
  if (!anchor.matches(`${CONTROL}, canvas`) || anchor.matches(FREE) || anchor.matches(':disabled')) return undefined;
  return read ? 'Press it again to use it.' : 'Press it twice to use it.';
}

interface Shown extends Explanation {
  /** Pressed once already. */
  read: boolean;
}

function Helping() {
  const [shown, setShown] = useState<Shown | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const spot = useFreeSpot(bar);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    /** Explained by a press, so the next press uses it. */
    let read: Element | null = null;
    /** This press is for reading. */
    let reading: Explanation | null = null;

    const show = (what: Explanation | null) => {
      clearTimeout(timer);
      setShown((now) => {
        const again = what !== null && what.anchor === read;
        return now && what && now.anchor === what.anchor && now.read === again ? now : what && { ...what, read: again };
      });
    };
    const soon = (what: Explanation | null, ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => show(what), ms);
    };
    const at = (target: EventTarget | null) =>
      target instanceof Element && !target.closest('[role="tooltip"]') ? explainAt(target) : null;
    const isFree = (target: EventTarget | null) => target instanceof Element && target.closest(FREE) !== null;

    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const what = at(e.target);
      if (what) soon(what, HOVER_MS);
      else if (!read) soon(null, LEAVE_MS);
    };
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof Element && hasKeyboardFocus(e.target)) show(at(e.target));
    };
    const onPress = (e: Event) => {
      // Enter and Space send a click without the rest.
      const starts = e.type === 'pointerdown' || (e.type === 'click' && (e as MouseEvent).detail === 0);
      if (starts) {
        const what = isFree(e.target) ? null : at(e.target);
        reading = what && what.anchor !== read ? what : null;
        // Using it: out of the way, so they see what it does.
        if (!reading) show(null);
      }
      if (!reading) return;
      e.stopPropagation();
      const slider = reading.anchor.matches('input[type="range"]');
      if (e.type === 'mousedown' || e.type === 'click' || (e.type === 'touchstart' && slider)) e.preventDefault();
      // A slider under a finger would move, so its touch ends here, without a click.
      if (e.type === 'click' || (e.type === 'touchstart' && slider)) {
        read = reading.anchor;
        show(reading);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Help goes, and the dialog under it stays.
      e.preventDefault();
      e.stopPropagation();
      useHelpStore.getState().setOn(false);
    };

    window.addEventListener('pointerover', onOver, true);
    window.addEventListener('focusin', onFocus, true);
    window.addEventListener('keydown', onKey, true);
    for (const type of PRESS) window.addEventListener(type, onPress, { capture: true, passive: false });
    document.documentElement.setAttribute('data-helping', '');
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerover', onOver, true);
      window.removeEventListener('focusin', onFocus, true);
      window.removeEventListener('keydown', onKey, true);
      for (const type of PRESS) window.removeEventListener(type, onPress, { capture: true });
      document.documentElement.removeAttribute('data-helping');
    };
  }, []);

  // Marks what the bubble is about, and keeps the browser from showing its own hint over it.
  const anchor = shown?.anchor;
  useEffect(() => {
    if (!anchor) return;
    const titled = anchor.closest(TITLED);
    const title = titled?.getAttribute('title');
    anchor.setAttribute('data-help-shown', '');
    if (titled && title) {
      titled.setAttribute('data-title', title);
      titled.removeAttribute('title');
    }
    return () => {
      anchor.removeAttribute('data-help-shown');
      if (!titled || !title) return;
      titled.removeAttribute('data-title');
      if (!titled.hasAttribute('title')) titled.setAttribute('title', title);
    };
  }, [anchor]);

  return (
    <>
      <div
        ref={bar}
        data-help-free
        style={spot}
        className="fixed bottom-[54px] right-4 z-[105] flex w-max max-w-[calc(100vw-16px)] items-center gap-3 rounded-panel border border-accent bg-bg-card py-1 pl-4 pr-1 font-sans text-ui-sm text-text-primary shadow-xl phone:right-2 phone:pl-3"
      >
        <p>
          <strong className="font-semibold">Help is on.</strong> Point at something, or tap it, to see what it is for.
        </p>
        <button
          type="button"
          onClick={() => useHelpStore.getState().setOn(false)}
          className="min-h-[32px] shrink-0 rounded-interactive border border-border-light px-3 hover:border-accent hover:text-accent phone:min-h-[44px]"
        >
          Leave Help <kbd className="font-sans text-ui-xs text-text-muted phone:hidden">Esc</kbd>
        </button>
      </div>
      {/* The bubble is for the eye; this says the same to a screen reader. */}
      <p role="status" className="sr-only">{shown && `${shown.name}: ${shown.text}`}</p>
      {shown && (
        <HelpBubble
          anchor={shown.anchor}
          name={shown.name}
          text={shown.text}
          proffie={shown.proffie}
          note={next(shown)}
          side="bottom"
          onClose={() => setShown(null)}
        />
      )}
    </>
  );
}
