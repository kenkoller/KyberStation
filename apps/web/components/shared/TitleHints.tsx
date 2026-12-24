'use client';

import { useCallback, useEffect, useState } from 'react';
import { about } from '@/lib/about';
import { useHelpStore } from '@/stores/helpStore';
import { HelpBubble, hasKeyboardFocus } from './HelpBubble';

const FOCUS_MS = 600;
const HOVER_MS = 350;
/** Going from one to the next while one is shown. */
const NEXT_MS = 60;
const PRESS_MS = 500;
/** A finger that moved this far is scrolling or dragging. */
const MOVED = 10;

const same = (a: string, b: string | null | undefined) => a.trim().toLowerCase() === (b ?? '').trim().toLowerCase();

interface Words {
  name?: string;
  text: string;
  note?: string;
}

const HINTED = '[title], [data-about]';

/** The element's own hint, if it says more than its name does. */
function hintOf(el: Element | null): Words | null {
  const known = about(el?.getAttribute('data-about'));
  if (known) return { ...known, name: el?.getAttribute('data-about-name') ?? known.name };
  const title = el?.getAttribute('title')?.trim();
  if (!el || !title) return null;
  return same(title, el.textContent) || same(title, el.getAttribute('aria-label')) ? null : { text: title };
}

/**
 * Browsers show a `title` to the mouse only. This shows the same words to
 * people who tab to a control, or press and hold it on a touch screen. What
 * stands for a style, an ignition or a retraction (`data-about`) explains it to
 * everyone, the mouse too. Mounted once per page.
 *
 * A control that does something of its own while it is held says so with
 * `data-own-press`.
 */
export function TitleHints() {
  const [hint, setHint] = useState<(Words & { anchor: Element }) | null>(null);
  const close = useCallback(() => setHint(null), []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let press: { x: number; y: number } | null = null;
    let swallowClick = false;
    let hovered: Element | null = null;
    const showSoon = (anchor: Element, words: Words, ms: number, then?: () => void) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!anchor.isConnected) return;
        setHint({ anchor, ...words });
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
      const words = el instanceof Element && hasKeyboardFocus(el) ? hintOf(el) : null;
      if (words) showSoon(el, words, FOCUS_MS);
    };
    let shown = false;
    const onOver = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || useHelpStore.getState().on) return;
      const el = e.target instanceof Element ? e.target.closest('[data-about]') : null;
      if (el === hovered) return;
      hovered = el;
      clearTimeout(timer);
      const words = hintOf(el);
      if (el && words) return showSoon(el, words, shown ? NEXT_MS : HOVER_MS, () => { shown = true; });
      if (shown) setHint(null);
      shown = false;
    };
    const onBlur = () => {
      forget();
      setHint(null);
    };
    const onDown = (e: PointerEvent) => {
      forget();
      swallowClick = false;
      if (e.pointerType === 'mouse') {
        // What it opens or changes is worth seeing.
        shown = false;
        return setHint(null);
      }
      if (!(e.target instanceof Element)) return;
      if (e.target.closest('[data-own-press], input, textarea, canvas')) return;
      const el = e.target.closest(HINTED);
      const words = hintOf(el);
      if (!el || !words) return;
      press = { x: e.clientX, y: e.clientY };
      showSoon(el, words, PRESS_MS, () => { swallowClick = true; });
    };
    const onMove = (e: PointerEvent) => {
      if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > MOVED) forget();
    };
    // The press was to read, not to use the button.
    const onClick = (e: MouseEvent) => {
      // What was pressed may be gone a moment later.
      if (!swallowClick) return setHint(null);
      swallowClick = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const onMenu = (e: Event) => {
      if (press) e.preventDefault();
    };

    document.addEventListener('pointerover', onOver);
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
      document.removeEventListener('pointerover', onOver);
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

  if (!hint) return null;
  // Beside a row of a list, so the next rows can be read.
  const side = hint.anchor.getAttribute('role') === 'option' ? 'right' : 'bottom';
  return <HelpBubble key={hint.text} anchor={hint.anchor} name={hint.name} text={hint.text} note={hint.note} side={side} seeThrough onClose={close} />;
}
