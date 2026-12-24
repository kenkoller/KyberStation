'use client';

import { useCallback, useEffect, useState } from 'react';
import { useHelpStore } from '@/stores/helpStore';
import { HelpBubble, hasKeyboardFocus } from './HelpBubble';

const FOCUS_MS = 600;
const PRESS_MS = 500;
/** A finger that moved this far is scrolling or dragging. */
const MOVED = 10;

const same = (a: string, b: string | null | undefined) => a.trim().toLowerCase() === (b ?? '').trim().toLowerCase();

/** The element's own hint, if it says more than its name does. */
function hintOf(el: Element | null): string | null {
  const title = el?.getAttribute('title')?.trim();
  if (!el || !title) return null;
  return same(title, el.textContent) || same(title, el.getAttribute('aria-label')) ? null : title;
}

/**
 * Browsers show a `title` to the mouse only. This shows the same words to
 * people who tab to a control, or press and hold it on a touch screen. Mounted
 * once per page.
 *
 * A control that does something of its own while it is held says so with
 * `data-own-press`.
 */
export function TitleHints() {
  const [hint, setHint] = useState<{ anchor: Element; text: string } | null>(null);
  const close = useCallback(() => setHint(null), []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let press: { x: number; y: number } | null = null;
    let swallowClick = false;
    const showSoon = (anchor: Element, text: string, ms: number, then?: () => void) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!anchor.isConnected) return;
        setHint({ anchor, text });
        then?.();
      }, ms);
    };
    const forget = () => {
      clearTimeout(timer);
      press = null;
    };

    const onFocus = (e: FocusEvent) => {
      const el = e.target as Element;
      // Help mode shows these words itself.
      if (useHelpStore.getState().on) return;
      const text = el instanceof Element && hasKeyboardFocus(el) ? hintOf(el) : null;
      if (text) showSoon(el, text, FOCUS_MS);
    };
    const onBlur = () => {
      forget();
      setHint(null);
    };
    const onDown = (e: PointerEvent) => {
      forget();
      swallowClick = false;
      if (e.pointerType === 'mouse' || !(e.target instanceof Element)) return;
      if (e.target.closest('[data-own-press], input, textarea, canvas')) return;
      const el = e.target.closest('[title]');
      const text = hintOf(el);
      if (!el || !text) return;
      press = { x: e.clientX, y: e.clientY };
      showSoon(el, text, PRESS_MS, () => { swallowClick = true; });
    };
    const onMove = (e: PointerEvent) => {
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVED) forget();
    };
    // The press was to read, not to use the button.
    const onClick = (e: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const onMenu = (e: Event) => {
      if (press) e.preventDefault();
    };

    document.addEventListener('focusin', onFocus);
    document.addEventListener('focusout', onBlur);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', forget, true);
    document.addEventListener('pointercancel', forget, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('contextmenu', onMenu, true);
    return () => {
      forget();
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('focusout', onBlur);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', forget, true);
      document.removeEventListener('pointercancel', forget, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('contextmenu', onMenu, true);
    };
  }, []);

  return hint && <HelpBubble key={hint.text} anchor={hint.anchor} text={hint.text} side="bottom" onClose={close} />;
}
