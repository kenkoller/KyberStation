// ─── Shared keyboard-shortcut registry ──────────────────────────────────────
//
// Single source of truth for every keyboard shortcut the editor binds. Both
// `useKeyboardShortcuts` (the event dispatcher) and the
// `KeyboardShortcutsModal` (the human-readable help overlay) import from
// here so the two stay in lockstep — if you add a shortcut, both the
// listener and the help modal pick it up for free.
//
// `key`  — the label shown in the help modal's <kbd> pill (human-facing).
// `code` — `KeyboardEvent.code` value; stable across keyboard layouts so
//          we switch on `code` inside the event handler. `null` for
//          non-effect shortcuts (e.g. Space, ?, F1) that the hook
//          handles specially.

export interface EffectShortcut {
  /** Human-facing label shown in the help modal's <kbd> tag. */
  key: string;
  /** `KeyboardEvent.code` for layout-stable matching. */
  code: string;
  /** Internal effect id passed to `triggerEffect` / `releaseEffect`. */
  effect: string;
  /** Display label shown next to the <kbd>. */
  label: string;
  /** Sustained effects toggle on/off per keypress; one-shots fire once. */
  sustained: boolean;
  /** What happens to the saber, for a hint: "Clash: something hits the blade". */
  says: string;
}

/** The hint on a button that plays an effect. */
export function effectHint(effect: string): string {
  const shortcut = EFFECT_SHORTCUTS.find((s) => s.effect === effect);
  if (!shortcut) return '';
  const { label, says, key, sustained } = shortcut;
  return `${label}: ${says}.${sustained ? ' It lasts until you press again.' : ''} Key: ${key}`;
}

/**
 * Effect triggers bound to single-letter keys. Order here is the order
 * shown in the help modal within each group.
 */
export const EFFECT_SHORTCUTS: readonly EffectShortcut[] = [
  // ── One-shot effects ──
  { key: 'C', code: 'KeyC', effect: 'clash',        label: 'Clash',      sustained: false, says: 'something hits the blade' },
  { key: 'B', code: 'KeyB', effect: 'blast',        label: 'Blast',      sustained: false, says: 'you block a blaster shot' },
  { key: 'S', code: 'KeyS', effect: 'stab',         label: 'Stab',       sustained: false, says: 'you stab with the tip' },
  { key: 'F', code: 'KeyF', effect: 'force',        label: 'Force',      sustained: false, says: 'you use the Force' },
  // ── Sustained effects (toggle on/off) ──
  { key: 'L', code: 'KeyL', effect: 'lockup',       label: 'Lockup',     sustained: true, says: 'two blades are pressed together' },
  { key: 'D', code: 'KeyD', effect: 'drag',         label: 'Drag',       sustained: true, says: 'the tip drags over the ground' },
  { key: 'M', code: 'KeyM', effect: 'melt',         label: 'Melt',       sustained: true, says: 'the tip melts through a door' },
  { key: 'N', code: 'KeyN', effect: 'lightning',    label: 'Lightning',  sustained: true, says: 'you block lightning' },
] as const;

/**
 * Fast `code` → shortcut lookup. Used by the event dispatcher to
 * resolve a KeyboardEvent into an effect definition without linear
 * scanning on every keystroke.
 */
export const EFFECT_SHORTCUTS_BY_CODE: ReadonlyMap<string, EffectShortcut> =
  new Map(EFFECT_SHORTCUTS.map((s) => [s.code, s]));

/** Convenience: set of effect ids that are sustained rather than one-shot. */
export const SUSTAINED_EFFECT_IDS: ReadonlySet<string> = new Set(
  EFFECT_SHORTCUTS.filter((s) => s.sustained).map((s) => s.effect),
);

/**
 * Blade-control shortcuts that aren't effect triggers. Kept separate so
 * the help modal can group them under their own heading.
 */
export interface BladeControlShortcut {
  key: string;
  label: string;
  /** Description of what the shortcut does. */
  description?: string;
}

export const BLADE_CONTROL_SHORTCUTS: readonly BladeControlShortcut[] = [
  { key: 'Space', label: 'Turn on or off', description: 'Light the blade, or put it out' },
  { key: '[',     label: 'Slower',           description: 'Play the preview slower: 2×, 1×, ½×, ¼×' },
  { key: ']',     label: 'Faster',           description: 'Play the preview faster: ¼×, ½×, 1×, 2×' },
] as const;

/**
 * Global / editor shortcuts (meta + non-effect keys). Shown in the help
 * modal under their own group. The modal and Settings reference this;
 * the event handlers live in their own feature hooks.
 */
export const EDITOR_SHORTCUTS: readonly BladeControlShortcut[] = [
  { key: 'H',     label: 'Help',                 description: 'Point at anything to see what it is for. Press again to stop' },
  { key: '?',     label: 'Keyboard shortcuts',   description: 'Show this list' },
  { key: 'F1',    label: 'Keyboard shortcuts',   description: 'The same list' },
  { key: 'Esc',   label: 'Close', description: 'Close a window, or leave the full screen' },
  // Left-rail overhaul (v0.14.0 PR 4): digit nav aliases added. Cmd-1
  // routes to /gallery; Cmd-2/3/4 flip uiStore.activeSection via the
  // sidebar; Cmd-5 toggles the 9-state All States takeover.
  { key: '\u23181',        label: 'Gallery',          description: 'Ready-made blades to start from' },
  { key: '\u23182',        label: 'Blade Style',      description: 'Open the Blade Style page' },
  { key: '\u23183',        label: 'Audio',            description: 'Open the Audio page' },
  { key: '\u23184',        label: 'Put it on my saber', description: 'Open the page with the steps for your saber' },
  { key: '\u23185',        label: 'All states',       description: 'Show the blade in all its states at once: off, lighting up, hit and so on' },
  { key: '\u2318K',        label: 'Find anything',    description: 'Type a few letters to find any page, effect or theme' },
  { key: '\u2318Z',        label: 'Undo' },
  { key: '\u2318\u21E7Z',  label: 'Redo' },
] as const;
