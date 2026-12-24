// ─── Combat-effects catalog — Sidebar A/B v2 Phase 4 ──────────────────
//
// Shared between CombatEffectsColumnA (the list + the leading GENERAL row)
// and CombatEffectsColumnB (the deep editor header). One table — id / label /
// desc / glyph / category / sustained / shortcut — drives both columns.
//
// Only what the saber can do is listed. The engine has more effects
// (shockwave, scatter, freeze and so on) that ProffieOS has no event for;
// their ideas live on as looks in packages/codegen/src/effectLooks.ts.
//
// ID alignment notes:
//   - `id` matches the `EffectType` union from `@kyberstation/engine`,
//     so passing `effect.id` straight to `triggerEffect` / `releaseEffect`
//     works without remapping.
//   - `shortcut` mirrors `EFFECT_SHORTCUTS` in `@/lib/keyboardShortcuts`.
//     If a shortcut moves there, this table must follow — the keyboard
//     module is the source of truth and the test below pins the link.
//
// Category buckets are visual-only — the list renders flat (one effect
// per row), but the category drives the glyph color and lets future
// sort modes group rows ("show only sustained" / "impacts first").

import type { EffectType } from '@kyberstation/engine';

export type CombatEffectCategory = 'impact' | 'sustained' | 'exotic';

export interface CombatEffectEntry {
  /** Engine `EffectType` id; passes straight to triggerEffect. */
  id: EffectType;
  /** Title-cased label shown in the row + B-column header. */
  label: string;
  /** 1-line description shown in the row + B-column header. */
  desc: string;
  /** Single-character glyph rendered in the 40×40 thumbnail well. */
  glyph: string;
  /** Visual grouping — drives the glyph badge color in the row. */
  category: CombatEffectCategory;
  /** Sustained = toggles on/off; one-shot = fires + decays. */
  sustained: boolean;
  /** Single-key keyboard shortcut (uppercase letter), if any. */
  shortcut: string | null;
}

export const COMBAT_EFFECTS: ReadonlyArray<CombatEffectEntry> = [
  // ── A hit ──
  { id: 'clash',     label: 'Clash',     desc: 'Two blades hit',                      glyph: '✦', category: 'impact',    sustained: false, shortcut: 'C' },
  { id: 'blast',     label: 'Blast',     desc: 'The blade stops a blaster bolt',      glyph: '◉', category: 'impact',    sustained: false, shortcut: 'B' },
  { id: 'stab',      label: 'Stab',      desc: 'A thrust with the tip',               glyph: '➤', category: 'impact',    sustained: false, shortcut: 'S' },

  // ── Held until released ──
  { id: 'lockup',    label: 'Lockup',    desc: 'Two blades pressed together',         glyph: '⚔', category: 'sustained', sustained: true,  shortcut: 'L' },
  { id: 'drag',      label: 'Drag',      desc: 'The tip dragged along the ground',    glyph: '↻', category: 'sustained', sustained: true,  shortcut: 'D' },
  { id: 'melt',      label: 'Melt',      desc: 'The tip burning through metal',       glyph: '◐', category: 'sustained', sustained: true,  shortcut: 'M' },
  { id: 'lightning', label: 'Lightning', desc: 'The blade blocks lightning',          glyph: '⚡', category: 'sustained', sustained: true,  shortcut: 'N' },

  { id: 'force',     label: 'Force',     desc: 'The Force button on the saber',       glyph: '◈', category: 'exotic',    sustained: false, shortcut: 'F' },
];

// ─── Swing row ───
//
// A swing is not an effect of the engine: it is played by moving the blade.
// Never pass this id to `triggerEffect`.

export const SWING_ROW_ID = 'swing' as const;

export const SWING_ROW = {
  id: SWING_ROW_ID,
  label: 'Swing',
  desc: 'The blade moves fast',
  glyph: '⟳',
} as const;

// ─── Special "GENERAL" row ────────────────────────────────────────────
//
// Hosts effect-related global config that doesn't belong to any one
// effect — Preon (pre-ignition flash) + Dual-Mode Ignition (angle-based
// ignition switching). Per `IgnitionRetractionColumnB.tsx` line 250's
// pointer card, these belong to "Combat Effects" in the new IA.
//
// The GENERAL row is treated specially: rendered first in Column A
// with a distinct "globe" glyph; its `id` does NOT exist in the engine
// `EffectType` union and therefore must NEVER be passed to
// `triggerEffect`. Column B branches on this id to swap views.

export const COMBAT_EFFECT_GENERAL_ID = '__general__' as const;

export interface CombatEffectGeneralEntry {
  id: typeof COMBAT_EFFECT_GENERAL_ID;
  label: string;
  desc: string;
  glyph: string;
}

export const COMBAT_EFFECT_GENERAL: CombatEffectGeneralEntry = {
  id: COMBAT_EFFECT_GENERAL_ID,
  label: 'General',
  desc: 'Preon flash · Dual-mode ignition · Effect log',
  glyph: '◌',
};

/** Row identity exposed to consumers: an effect, the swing row or the GENERAL row. */
export type CombatEffectRowId = typeof COMBAT_EFFECT_GENERAL_ID | typeof SWING_ROW_ID | EffectType;

/**
 * Type guard: is the row id an actual effect (i.e. safe to pass to
 * `triggerEffect`)? Exported because Column B's trigger-button
 * + filtered log code paths must NOT activate when GENERAL is selected.
 */
export function isEffectRowId(id: CombatEffectRowId | string): id is EffectType {
  if (id === COMBAT_EFFECT_GENERAL_ID) return false;
  return COMBAT_EFFECTS.some((e) => e.id === id);
}

export function getCombatEffect(id: string): CombatEffectEntry | undefined {
  return COMBAT_EFFECTS.find((e) => e.id === id);
}

// Default selection — opens the panel on Clash since it's the most
// common effect users tune first (per existing EffectPanel ordering).
export const DEFAULT_COMBAT_EFFECT_ID: EffectType = 'clash';
