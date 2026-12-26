'use client';

import { useCallback, useRef } from 'react';
import { useModalDialog } from '@/hooks/useModalDialog';
import {
  BLADE_CONTROL_SHORTCUTS,
  EDITOR_SHORTCUTS,
  EFFECT_SHORTCUTS,
  type EffectShortcut,
} from '@/lib/keyboardShortcuts';
import { SMALL_BUTTON } from './settings/parts';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutRow {
  key: string;
  label: string;
  description?: string;
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="px-2 py-0.5 rounded bg-bg-surface border border-border-light text-ui-xs text-text-primary font-mono tabular-nums shrink-0">
      {children}
    </kbd>
  );
}

function ShortcutGroup({ title, about, rows }: { title: string; about?: string; rows: readonly ShortcutRow[] }) {
  return (
    <section className="break-inside-avoid pb-5">
      <h3 className="text-ui-sm font-semibold text-text-primary">{title}</h3>
      {about && <p className="text-ui-xs text-text-secondary">{about}</p>}
      <ul className="mt-1.5 divide-y divide-border-subtle rounded-panel border border-border-subtle bg-bg-surface">
        {rows.map((row) => (
          <li key={`${row.key}-${row.label}`} className="flex items-center justify-between gap-4 px-3 py-1.5">
            <span className="min-w-0">
              <span className="block text-ui-sm text-text-primary">{row.label}</span>
              {row.description && <span className="block text-ui-xs text-text-secondary">{row.description}</span>}
            </span>
            <Kbd>{row.key}</Kbd>
          </li>
        ))}
      </ul>
    </section>
  );
}

const toRow = ({ key, label }: EffectShortcut): ShortcutRow => ({ key, label });
const ONCE = EFFECT_SHORTCUTS.filter((s) => !s.sustained).map(toRow);
const STAY_ON = EFFECT_SHORTCUTS.filter((s) => s.sustained).map(toRow);

/** Every key the editor listens to. The list comes from what listens to the keys, so it can't be out of date. */
export function KeyboardShortcutsModal({ isOpen, onClose }: KeyboardShortcutsModalProps) {
  // The dialog takes the focus again when it gets another `onClose`, so it gets one for good.
  const latestClose = useRef(onClose);
  latestClose.current = onClose;
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen, onClose: useCallback(() => latestClose.current(), []) });

  if (!isOpen) return null;
  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyboard-shortcuts-modal-title"
    >
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border-light bg-bg-secondary shadow-2xl">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border-subtle px-5 py-3">
          <div>
            <h2 id="keyboard-shortcuts-modal-title" className="text-ui-xl font-semibold text-text-primary">Keyboard shortcuts</h2>
            <p className="text-ui-xs text-text-secondary">Press <Kbd>?</Kbd> to open this list. The keys rest while you type in a field.</p>
          </div>
          <button type="button" onClick={onClose} className={SMALL_BUTTON}>Close</button>
        </header>
        <div className="min-h-0 flex-1 gap-6 overflow-y-auto px-5 pt-4 tablet:columns-2 desktop:columns-2">
          <ShortcutGroup title="Blade" rows={BLADE_CONTROL_SHORTCUTS} />
          <ShortcutGroup title="Effects that play once" rows={ONCE} />
          <ShortcutGroup title="Effects that stay on" about="Press once to start, again to stop." rows={STAY_ON} />
          <ShortcutGroup title="Editor" rows={EDITOR_SHORTCUTS} />
        </div>
      </div>
    </div>
  );
}
