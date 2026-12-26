'use client';

// ─── EffectsPinDropdown + PinnedEffectChips ─────────────────────────────────
//
// W4 (2026-04-22): effects-visibility rework for the action bar.
//
// `PinnedEffectChips` renders the user's currently pinned effects as
// clickable `EffectChip` instances in render order.
//
// `EffectsPinDropdown` lists every effect: its name plays it, and the box in
// front of it gives it a button of its own (`pinnedEffects` in uiStore).

import { useMemo } from 'react';
import { useUIStore } from '@/stores/uiStore';
import { EFFECT_SHORTCUTS, effectHint, type EffectShortcut } from '@/lib/keyboardShortcuts';
import { EffectChip } from '@/components/editor/EffectChip';
import { Popover } from '@/components/shared/Popover';
import { useBladeStore } from '@/stores/bladeStore';

// ─── Pure helpers (exported for tests) ──────────────────────────────────────

/**
 * Order the pinned effects as they should render left-to-right. We
 * preserve the user's pin order exactly — `pinnedEffects` is the
 * source of truth. Invalid entries (effects not present in
 * EFFECT_SHORTCUTS anymore) are dropped silently.
 */
export function orderPinnedEffects(
  pinned: readonly string[],
  known: readonly EffectShortcut[] = EFFECT_SHORTCUTS,
): EffectShortcut[] {
  const byKey = new Map(known.map((s) => [s.effect, s]));
  return pinned
    .map((id) => byKey.get(id))
    .filter((s): s is EffectShortcut => s !== undefined);
}

// ─── Pinned chips ────────────────────────────────────────────────────────────

interface PlayProps {
  /** Matches `toggleOrTriggerEffect` from `@/lib/effectToggle` — the
   *  shared trigger/release dispatcher keyboard + click paths both use. */
  onToggle: (
    effectType: string,
    handlers: { triggerEffect: (type: string) => void; releaseEffect: (type: string) => void },
  ) => void;
  triggerHandler: (type: string) => void;
  releaseHandler: (type: string) => void;
}

export function PinnedEffectChips({ onToggle, triggerHandler, releaseHandler }: PlayProps) {
  const pinnedEffects = useUIStore((s) => s.pinnedEffects);
  const ordered = useMemo(() => orderPinnedEffects(pinnedEffects), [pinnedEffects]);

  return (
    <>
      {ordered.map((shortcut) => (
        <EffectChip
          key={shortcut.effect}
          type={shortcut.effect as Parameters<typeof EffectChip>[0]['type']}
          label={shortcut.label}
          hotkey={shortcut.key}
          onToggle={onToggle}
          triggerHandler={triggerHandler}
          releaseHandler={releaseHandler}
        />
      ))}
    </>
  );
}

// ─── Dropdown ────────────────────────────────────────────────────────────────

export function EffectsPinDropdown({ onToggle, triggerHandler, releaseHandler }: PlayProps) {
  const isOn = useBladeStore((s) => s.isOn);
  const pinnedEffects = useUIStore((s) => s.pinnedEffects);
  const setPinnedEffects = useUIStore((s) => s.setPinnedEffects);
  const togglePinnedEffect = useUIStore((s) => s.togglePinnedEffect);

  const allPinned = EFFECT_SHORTCUTS.every((s) =>
    pinnedEffects.includes(s.effect),
  );

  const onToggleShowAll = () => {
    if (allPinned) {
      // All pinned → unpin everything (no effects visible, IGNITE alone).
      setPinnedEffects([]);
    } else {
      // Pin every known effect, preserving the canonical EFFECT_SHORTCUTS
      // order.
      setPinnedEffects(EFFECT_SHORTCUTS.map((s) => s.effect));
    }
  };

  return (
    <Popover
      label="All effects"
      help="pin-effects"
      width={290}
      title="All effects, and which ones get a button here"
      className="px-2 py-1 text-ui-xs rounded border border-border-subtle text-text-muted hover:text-accent hover:border-accent-border transition-colors"
      button="+ More ▾"
    >
      <div className="text-ui-sm" data-help="pin-effects">
          <p className="px-1.5 pb-1 text-ui-xs text-text-muted">
            {isOn ? 'Press a name to play it.' : 'Turn the blade on to play them.'} Tick the ones that get a button.
          </p>
          <ul>
            {EFFECT_SHORTCUTS.map((s) => (
              <li key={s.effect} className="flex items-center rounded hover:bg-bg-surface">
                <label className="flex h-7 w-8 cursor-pointer items-center justify-center">
                  <span className="sr-only">A button for {s.label}</span>
                  <input type="checkbox" checked={pinnedEffects.includes(s.effect)} onChange={() => togglePinnedEffect(s.effect)} className="accent-current" />
                </label>
                <button
                  type="button"
                  disabled={!isOn}
                  title={effectHint(s.effect)}
                  onClick={() => onToggle(s.effect, { triggerEffect: triggerHandler, releaseEffect: releaseHandler })}
                  className="flex min-h-7 min-w-0 flex-1 items-center justify-between gap-2 pr-2 text-left text-text-primary hover:text-accent disabled:text-text-muted"
                >
                  <span className="truncate">{s.label}</span>
                  <kbd className="font-mono text-ui-xs text-text-muted">{s.key}</kbd>
                </button>
              </li>
            ))}
          </ul>
          <label className="mt-1 flex min-h-7 cursor-pointer items-center border-t border-border-subtle pt-1 text-text-secondary">
            <span className="flex w-8 justify-center"><input type="checkbox" checked={allPinned} onChange={onToggleShowAll} className="accent-current" /></span>
            A button for each
          </label>
      </div>
    </Popover>
  );
}
