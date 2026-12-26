'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useHelpStore } from '@/stores/helpStore';
import { HelpBubble, hasKeyboardFocus, type HelpSide } from './HelpBubble';

interface HelpTooltipProps {
  /** Name of what this explains, as it reads on screen. Makes the button "Help: Shimmer". */
  about: string;
  /** What it does on the blade, when you'd want it, and any limit. */
  text: string;
  /** The ProffieOS template behind it (e.g. "AudioFlicker<>"), for people who read code. */
  proffie?: string;
  /** Preferred side; the other one is used when there is no room. */
  position?: HelpSide;
}

const HOVER_MS = 350;
const LEAVE_MS = 150;

/**
 * The "?" next to a control. Rest the mouse on it, tab to it, or tap it; a
 * click keeps it open. Put it next to a `<label>`, never inside one, or its
 * name becomes part of the control's name.
 */
export function HelpTooltip({ about, text, proffie, position = 'top' }: HelpTooltipProps) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  // "kept" stays when the mouse leaves.
  const [open, setOpen] = useState<'no' | 'peek' | 'kept'>('no');

  const after = useCallback((ms: number, next: 'no' | 'peek') => {
    clearTimeout(timer.current);
    // Help mode shows these words itself.
    if (next === 'peek' && useHelpStore.getState().on) return;
    timer.current = setTimeout(() => setOpen((now) => (now === 'kept' ? now : next)), ms);
  }, []);
  const close = useCallback(() => {
    clearTimeout(timer.current);
    setOpen('no');
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <span className="relative inline-flex shrink-0 items-center">
      <button
        ref={button}
        type="button"
        aria-label={`Help: ${about}`}
        aria-describedby={id}
        onClick={() => {
          clearTimeout(timer.current);
          setOpen((now) => (now === 'kept' ? 'no' : 'kept'));
        }}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') after(HOVER_MS, 'peek'); }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') after(LEAVE_MS, 'no'); }}
        onFocus={(e) => { if (hasKeyboardFocus(e.currentTarget)) after(0, 'peek'); }}
        onBlur={close}
        className="group relative inline-flex h-6 w-6 min-h-0 min-w-0 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:text-accent focus-visible:text-accent"
      >
        <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full border border-border-subtle font-sans text-ui-xs font-bold leading-none group-hover:border-accent-border group-focus-visible:border-accent-border">?</span>
      </button>
      <span id={id} hidden>{text}</span>
      {open !== 'no' && button.current && (
        <HelpBubble
          anchor={button.current}
          text={text}
          proffie={proffie}
          side={position}
          onClose={close}
          onPointerEnter={() => clearTimeout(timer.current)}
          onPointerLeave={() => after(LEAVE_MS, 'no')}
        />
      )}
    </span>
  );
}
