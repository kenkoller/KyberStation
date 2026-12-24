'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type HelpSide = 'top' | 'bottom' | 'left' | 'right';

/** Bubbles stay this far from the edges of the screen. */
const EDGE = 8;
/** Room between a bubble and what it explains. */
const GAP = 8;

/** Where the bubble goes: on the wished side, or the other one when there is no room. */
export function placeBubble(
  anchor: Pick<DOMRect, 'top' | 'left' | 'right' | 'bottom' | 'width' | 'height'>,
  bubble: { width: number; height: number },
  wished: HelpSide,
  screen: { width: number; height: number },
): { top: number; left: number } {
  const fits: Record<HelpSide, boolean> = {
    top: anchor.top - bubble.height - GAP >= EDGE,
    bottom: anchor.bottom + bubble.height + GAP <= screen.height - EDGE,
    left: anchor.left - bubble.width - GAP >= EDGE,
    right: anchor.right + bubble.width + GAP <= screen.width - EDGE,
  };
  const order: HelpSide[] = wished === 'top' || wished === 'bottom'
    ? [wished, wished === 'top' ? 'bottom' : 'top']
    : [wished, wished === 'left' ? 'right' : 'left', 'top', 'bottom'];
  const side = order.find((s) => fits[s]) ?? wished;

  const across = anchor.left + anchor.width / 2 - bubble.width / 2;
  const down = anchor.top + anchor.height / 2 - bubble.height / 2;
  const at = {
    top: { top: anchor.top - bubble.height - GAP, left: across },
    bottom: { top: anchor.bottom + GAP, left: across },
    left: { top: down, left: anchor.left - bubble.width - GAP },
    right: { top: down, left: anchor.right + GAP },
  }[side];
  return {
    top: Math.max(EDGE, Math.min(at.top, screen.height - bubble.height - EDGE)),
    left: Math.max(EDGE, Math.min(at.left, screen.width - bubble.width - EDGE)),
  };
}

/** Focus that came from the keyboard, not from a click. */
export function hasKeyboardFocus(el: Element): boolean {
  try {
    return el.matches(':focus-visible');
  } catch {
    return el === document.activeElement;
  }
}

interface HelpBubbleProps {
  anchor: Element;
  /** What the words are about, when the bubble isn't right beside its name. */
  name?: string;
  text: string;
  /** The ProffieOS template behind it, for people who read code. */
  proffie?: string;
  /** What to do next, under the words. */
  note?: string;
  side?: HelpSide;
  /** The mouse goes through it, to what is under it. */
  seeThrough?: boolean;
  onClose: () => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}

/**
 * The bubble with a piece of help. It follows what it explains when the page
 * scrolls, and closes with Escape or a press somewhere else. Screen readers get
 * the text from the control itself, so the bubble is hidden from them.
 */
export function HelpBubble({ anchor, name, text, proffie, note, side = 'top', seeThrough, onClose, onPointerEnter, onPointerLeave }: HelpBubbleProps) {
  const bubble = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);

  const place = useCallback(() => {
    if (!bubble.current) return;
    const rect = anchor.getBoundingClientRect();
    const gone = rect.bottom < 0 || rect.top > window.innerHeight;
    if (gone) return onClose();
    setAt(placeBubble(
      rect,
      { width: bubble.current.offsetWidth, height: bubble.current.offsetHeight },
      side,
      { width: window.innerWidth, height: window.innerHeight },
    ));
  }, [anchor, side, onClose]);

  useLayoutEffect(place, [place, text]);

  useEffect(() => {
    const onDown = (e: Event) => {
      const target = e.target as Node;
      if (!bubble.current?.contains(target) && !anchor.contains(target)) onClose();
    };
    // Before anything else hears it: Escape closes the bubble, not the dialog
    // under it. One that only shows while you point is not worth a key of its own.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (!seeThrough) e.stopPropagation();
      onClose();
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [anchor, onClose, place, seeThrough]);

  return createPortal(
    <div
      ref={bubble}
      role="tooltip"
      aria-hidden="true"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      // Above every dialog.
      style={{ position: 'fixed', top: at?.top ?? 0, left: at?.left ?? 0, zIndex: 110, visibility: at ? 'visible' : 'hidden' }}
      className={`${seeThrough ? 'pointer-events-none ' : ''}w-64 max-w-[calc(100vw-16px)] rounded-lg border border-border-light bg-bg-card p-2.5 text-left font-sans normal-case tracking-normal shadow-xl`}
    >
      {name && <p className="mb-0.5 text-ui-sm font-semibold text-text-primary">{name}</p>}
      <p className="text-ui-sm font-normal leading-relaxed text-text-primary">{text}</p>
      {proffie && (
        <p className="mt-1.5 break-words border-t border-border-subtle pt-1.5 font-mono text-ui-xs font-normal leading-snug text-accent">
          ProffieOS: {proffie}
        </p>
      )}
      {note && <p className="mt-1.5 border-t border-border-subtle pt-1.5 text-ui-xs font-normal text-text-secondary">{note}</p>}
    </div>,
    document.body,
  );
}
