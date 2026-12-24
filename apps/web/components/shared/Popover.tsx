'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/** Closes the window that is open now, so there is never more than one. */
let closeOther: (() => void) | null = null;

const GAP = 6;
const EDGE = 12;

/**
 * A button and the small window it opens. The window goes where there is more
 * room, stays inside the screen, and closes on Escape or a press elsewhere.
 */
export function Popover({ label, button, className, title, about, help, width = 340, wrapperClassName = '', children }: {
  /** What the window is called for a screen reader. */
  label: string;
  button: ReactNode;
  className: string;
  title?: string;
  /** What is picked now, as a key of lib/about.ts. Shown instead of the title. */
  about?: string;
  help?: string;
  width?: number;
  wrapperClassName?: string;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const open = place !== null;
  const close = useCallback(() => setPlace(null), []);

  const press = () => {
    if (open) return close();
    const at = trigger.current!.getBoundingClientRect();
    const below = window.innerHeight - at.bottom;
    const wide = Math.min(width, window.innerWidth - 2 * EDGE);
    setPlace({
      position: 'fixed',
      width: wide,
      left: Math.max(EDGE, Math.min(at.left, window.innerWidth - wide - EDGE)),
      ...(below >= Math.min(320, at.top) ? { top: at.bottom + GAP, maxHeight: below - GAP - EDGE } : { bottom: window.innerHeight - at.top + GAP, maxHeight: at.top - GAP - EDGE }),
    });
  };

  useEffect(() => {
    if (!open) return;
    closeOther?.();
    closeOther = close;
    panel.current?.focus();
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    document.addEventListener('pointerdown', away);
    window.addEventListener('resize', close);
    return () => {
      if (closeOther === close) closeOther = null;
      document.removeEventListener('pointerdown', away);
      window.removeEventListener('resize', close);
    };
  }, [open, close]);

  return (
    <div
      ref={root}
      className={wrapperClassName}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        e.stopPropagation();
        close();
        trigger.current?.focus();
      }}
    >
      <button ref={trigger} type="button" aria-haspopup="dialog" aria-expanded={open} title={about ? undefined : title} data-about={about} data-help={help} onClick={press} className={className}>
        {button}
      </button>
      {open && (
        <div
          ref={panel}
          role="dialog"
          aria-label={label}
          tabIndex={-1}
          style={place}
          className="z-50 overflow-y-auto rounded-panel border border-border-light bg-bg-secondary p-3 shadow-2xl outline-none"
        >
          {typeof children === 'function' ? children(close) : children}
        </div>
      )}
    </div>
  );
}
