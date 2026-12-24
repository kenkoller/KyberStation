'use client';

// ─── QuickTransitionPicker — shared internal for QuickIgnition/Retraction ──
//
// Compact control for the Inspector sidebar. Renders as:
//
//   LABEL
//   [▦]  Current Name
//   ───●─────────────  [ 500 ] ms
//     ▼ click thumbnail → MGP expands here
//
// Both QuickIgnitionPicker and QuickRetractionPicker are near-identical —
// they differ only in the items catalog, the label, the active value
// selector, the ms field, and the onSelect / onChangeMs handlers. This
// helper consumes all of those as props so each wrapper stays thin.
//
// The picker is an INLINE expansion (not a portal popover). The Inspector
// sidebar is narrow enough that the MGP's 3-col card grid fits directly
// below the row without overlap concerns, and inline reveal keeps the
// control self-contained so it scrolls with the rest of the Inspector.
//
// Keyboard: Escape collapses the expanded picker. Selecting an item
// auto-collapses. Focus returns to the trigger button on close.

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { TimeField } from '@/components/shared/TimeField';
import {
  MiniGalleryPicker,
  type MiniGalleryItem,
} from '@/components/shared/MiniGalleryPicker';

export interface QuickTransitionPickerProps {
  /** Visible section heading — usually 'IGNITION' or 'RETRACTION'. */
  label: string;
  /** Catalog of MGP items (id, label, thumbnail, description). */
  items: MiniGalleryItem[];
  /** Currently-selected item id (`config.ignition` / `config.retraction`). */
  activeId: string;
  /** Commit a new id back to the bladeStore. */
  onSelect: (id: string) => void;
  /** Current ms timing (`config.ignitionMs` / `config.retractionMs`). */
  ms: number;
  /** Commit a new ms value back to the bladeStore. */
  onChangeMs: (ms: number) => void;
  /** What the time does on the blade. */
  msTitle: string;
  /** Plays the transition, once the time is set. */
  onShow?: () => void;
  /** ARIA label for the MGP listbox. */
  pickerAriaLabel?: string;
}

/** Resolve the active MGP item, falling back to a neutral placeholder. */
export function findActiveItem(
  items: MiniGalleryItem[],
  activeId: string,
): MiniGalleryItem | undefined {
  return items.find((it) => it.id === activeId);
}

export function QuickTransitionPicker({
  label,
  items,
  activeId,
  onSelect,
  ms,
  onChangeMs,
  msTitle,
  onShow,
  pickerAriaLabel,
}: QuickTransitionPickerProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const expandedId = useId();

  const active = findActiveItem(items, activeId);
  const activeLabel = active?.label ?? activeId;
  const activeThumbnail: ReactNode = active?.thumbnail ?? null;
  // T1.2 (2026-04-29): when the registry ships an optimised 24×24
  // SVG, render it natively instead of scaling the 100×60 down.
  // Falls through to the scale-transform branch below when absent.
  const activeCompactThumbnail: ReactNode = active?.compactThumbnail ?? null;

  const toggle = useCallback(() => setOpen((v) => !v), []);

  // Close on Escape when expanded. Focus returns to the trigger button so
  // keyboard users don't lose their place.
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open]);

  const handlePick = useCallback(
    (id: string) => {
      onSelect(id);
      setOpen(false);
      // Restore focus to the trigger so the next Tab continues where the
      // user started rather than jumping to whatever came after the now-
      // unmounted MGP.
      triggerRef.current?.focus();
    },
    [onSelect],
  );

  return (
    <div data-testid="quick-transition-picker" data-transition-label={label}>
      <h3 className="font-mono uppercase text-ui-xs tracking-[0.12em] text-text-secondary mb-1">
        {label}
      </h3>
      <div className="flex items-center gap-2 h-8">
        {/* Thumbnail trigger — 24×24 button with the active transition's SVG. */}
        <button
          type="button"
          ref={triggerRef}
          onClick={toggle}
          aria-expanded={open}
          aria-controls={expandedId}
          aria-label={`Change ${label.toLowerCase()}, now ${activeLabel}`}
          title={active?.description ?? `Change ${label.toLowerCase()}`}
          className={`shrink-0 w-6 h-6 rounded overflow-hidden flex items-center justify-center bg-bg-deep transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            open
              ? 'border-2 border-accent'
              : 'border border-border-subtle hover:border-accent-border'
          }`}
        >
          {/* T1.2 (2026-04-29): two render paths depending on whether
              the registry shipped an optimised 24×24 compactThumbnail.
              When present, render it at native 24×24 — strokes/fills
              authored at the small scale read crisper. When absent,
              fall back to the legacy 100×60 down-scaled-by-0.24
              transform that ships today. */}
          {activeCompactThumbnail !== null ? (
            <span
              aria-hidden="true"
              className="block pointer-events-none"
              style={{ width: 24, height: 24 }}
            >
              {activeCompactThumbnail}
            </span>
          ) : (
            <span
              aria-hidden="true"
              className="block pointer-events-none"
              style={{
                width: 100,
                height: 60,
                transform: 'scale(0.24)',
                transformOrigin: 'center',
              }}
            >
              {activeThumbnail}
            </span>
          )}
        </button>

        <span
          className="flex-1 text-ui-sm text-text-primary truncate"
          title={activeLabel}
        >
          {activeLabel}
        </span>
      </div>
      <TimeField
        name={`${label[0]}${label.slice(1).toLowerCase()} time`}
        ms={ms}
        onChange={onChangeMs}
        onDone={onShow}
        title={msTitle}
      />

      {/* Expanded picker — inline below the row. Mounted only when open so
          the MGP's matchMedia listener doesn't spin up on every mount. */}
      {open ? (
        <div id={expandedId} className="mt-1.5">
          <MiniGalleryPicker
            items={items}
            activeId={activeId}
            onSelect={handlePick}
            columns={3}
            ariaLabel={pickerAriaLabel ?? `${label} picker`}
          />
        </div>
      ) : null}
    </div>
  );
}
