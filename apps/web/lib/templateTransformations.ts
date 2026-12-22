// ─── Template Transformations ──────────────────────────────────────
//
// Phase 6: AST-to-AST transformations for ProffieOS template editing.
// Four tools matching Fredrik's Style Editor toolbar:
//
//   1. Expand   — expand shorthand (StyleNormalPtr, StyleFirePtr, …) to full form
//   2. Layerize — wrap non-Layers root in Layers<>
//   3. Argify   — let Fett263 Edit Mode change colors and on/off times
//   4. Rotate   — rotate ColorChange color arguments
//
// All transformations are immutable — they return new TemplateNode trees.

/**
 * Minimal TemplateNode shape (same contract as templateSerializer.ts).
 */
interface TemplateNode {
  name: string;
  args: TemplateNode[];
}

// ─── Helpers ─

function node(name: string, args: TemplateNode[] = []): TemplateNode {
  return { name, args };
}

function deepClone(n: TemplateNode): TemplateNode {
  return JSON.parse(JSON.stringify(n));
}

/** Check if a node name looks like a bare integer literal (positive or negative). */
function isIntegerLiteral(name: string): boolean {
  return /^-?\d+$/.test(name);
}

/** Check if this node is a simple named color (Red, Blue, White, etc.). */
function isNamedColor(name: string): boolean {
  return NAMED_COLORS.has(name);
}

/** Check if this node is an Rgb<r,g,b> or Rgb16<r,g,b> call with 3 integer args. */
function isRgbNode(n: TemplateNode): boolean {
  return (
    (n.name === 'Rgb' || n.name === 'Rgb16') &&
    n.args.length === 3 &&
    n.args.every((a) => isIntegerLiteral(a.name) && a.args.length === 0)
  );
}

/** Check if a node represents a color value (named, Rgb, Rgb16, RgbArg, Hue). */
function _isColorValue(n: TemplateNode): boolean {
  return isNamedColor(n.name) || isRgbNode(n) || n.name === 'RgbArg' || n.name === 'Hue';
}
// Exported for potential future use in advanced argify heuristics
export { _isColorValue as isColorValue };

const NAMED_COLORS = new Set([
  'Red', 'Green', 'Blue', 'White', 'Black', 'Yellow', 'Cyan', 'Magenta',
  'Orange', 'Pink', 'DeepSkyBlue', 'DodgerBlue', 'Purple', 'Brown',
  'Gray', 'Silver', 'Gold', 'Lime', 'Maroon', 'Navy', 'Olive', 'Teal',
  'Crimson', 'Coral', 'Salmon', 'Tomato', 'Violet', 'Indigo', 'Turquoise',
  'AliceBlue', 'Aqua', 'Aquamarine', 'Azure', 'Bisque', 'BlanchedAlmond',
  'Chartreuse', 'Cornsilk', 'DarkOrange', 'DeepPink', 'FloralWhite',
  'ForestGreen', 'Fuchsia', 'GhostWhite', 'GreenYellow', 'HoneyDew',
  'HotPink', 'Ivory', 'LavenderBlush', 'LemonChiffon', 'LightCyan',
  'LightPink', 'LightSalmon', 'LightSkyBlue', 'LightYellow', 'MintCream',
  'MistyRose', 'Moccasin', 'NavajoWhite', 'PaleGreen', 'PapayaWhip',
  'PeachPuff', 'RoyalBlue', 'SeaShell', 'Snow', 'SpringGreen', 'SteelBlue',
  'Amber',
]);

// ─── 1. Expand ─
//
// Each expansion is what the ProffieOS function builds (`styles/legacy_styles.h`
// and `styles/fire.h`), with one change: ignition and retraction become
// `InOutTr<…, TrWipe<…>, TrWipeIn<…>>`, the same wipe in a form that can be
// swapped for another transition.

function withDefaults(args: TemplateNode[], defaults: string[]): TemplateNode[] {
  return defaults.map((value, i) => deepClone(args[i] ?? node(value)));
}

function lockupFlicker(color: TemplateNode): TemplateNode {
  return node('LockupL', [node('AudioFlickerL', [color])]);
}

function inOut(
  layers: TemplateNode[],
  outMs: TemplateNode,
  inMs: TemplateNode,
  suffix = '',
): TemplateNode {
  return node('InOutTr', [
    node('Layers', layers),
    node(`TrWipe${suffix}`, [deepClone(outMs)]),
    node(`TrWipeIn${suffix}`, [deepClone(inMs)]),
  ]);
}

/** Shorthand → how many arguments ProffieOS requires. */
const SHORTHANDS: Record<string, number> = {
  StyleNormalPtr: 4,
  StyleNormalPtrX: 4,
  StyleRainbowPtr: 2,
  StyleRainbowPtrX: 2,
  StyleFirePtr: 2,
  StyleStrobePtr: 5,
};

/**
 * Expand a shorthand style into the layers it stands for, so each part can be
 * edited. Anything else is returned unchanged. Only the root is looked at:
 * these are functions, so C++ doesn't allow them inside another template.
 */
export function expandTemplate(root: TemplateNode): TemplateNode {
  if (!isExpandable(root)) return root;
  const suffix = root.name.endsWith('X') ? 'X' : '';

  switch (root.name) {
    case 'StyleNormalPtr':
    case 'StyleNormalPtrX': {
      const [color, clash, outMs, inMs] = root.args;
      const [lockup, blast] = withDefaults(root.args.slice(4), ['White', 'White']);
      return inOut(
        [
          deepClone(color),
          node('SimpleClashL', [deepClone(clash)]),
          lockupFlicker(lockup),
          node('BlastL', [blast]),
        ],
        outMs,
        inMs,
        suffix,
      );
    }

    case 'StyleRainbowPtr':
    case 'StyleRainbowPtrX': {
      const [outMs, inMs] = root.args;
      const [clash, lockup] = withDefaults(root.args.slice(2), ['White', 'White']);
      return inOut(
        [node('Rainbow'), lockupFlicker(lockup), node('SimpleClashL', [clash])],
        outMs,
        inMs,
        suffix,
      );
    }

    case 'StyleStrobePtr': {
      const [color, clash, frequency, outMs, inMs] = root.args;
      const strobe = (hz: string) =>
        node('Strobe', [node('Black'), deepClone(color), node(hz), node('1')]);
      return inOut(
        [
          strobe(frequency.name),
          node('LockupL', [strobe(String(3 * Number(frequency.name)))]),
          node('SimpleClashL', [deepClone(clash)]),
        ],
        outMs,
        inMs,
      );
    }

    default: {
      // StyleFirePtr. Fire turns itself on and off, and the third argument
      // (blade number) no longer does anything.
      const [c1, c2] = root.args;
      const [delay, speed, ...heat] = withDefaults(root.args.slice(3), [
        '0', '2',
        '0', '2000', '5', // normal
        '3000', '0', '0', // clash
        '0', '5000', '10', // lockup
        '0', '0', '10', // off
      ]);
      const configs = [0, 3, 6, 9].map((i) => node('FireConfig', heat.slice(i, i + 3)));
      return node('StyleFire', [deepClone(c1), deepClone(c2), delay, speed, ...configs]);
    }
  }
}

/** Whether the style is a shorthand with everything ProffieOS requires. */
export function isExpandable(root: TemplateNode): boolean {
  const required = Object.hasOwn(SHORTHANDS, root.name) ? SHORTHANDS[root.name] : Infinity;
  if (root.args.length < required) return false;
  // Lockup triples the strobe frequency, which needs a number.
  return root.name !== 'StyleStrobePtr' || isIntegerLiteral(root.args[2].name);
}

// ─── 2. Layerize ─

/**
 * Put the style in `Layers<>`, ready for more layers on top.
 *
 * `InOutTr<style, …>` keeps its transitions outside and gets the `Layers<>`
 * around its first argument, so added layers turn on and off with the blade.
 */
export function layerizeTemplate(root: TemplateNode): TemplateNode {
  if (!isLayerizable(root)) return root;
  if (root.name === 'InOutTr') {
    const [base, ...transitions] = root.args;
    return { ...root, args: [node('Layers', [deepClone(base)]), ...transitions.map(deepClone)] };
  }
  return node('Layers', [deepClone(root)]);
}

/** Whether Layerize would change anything. */
export function isLayerizable(root: TemplateNode): boolean {
  if (root.name === 'Layers') return false;
  // A shorthand is a function call: expand it first.
  if (Object.hasOwn(SHORTHANDS, root.name)) return false;
  return !(root.name === 'InOutTr' && (root.args.length === 0 || root.args[0].name === 'Layers'));
}

// ─── 3. Argify ─
//
// The Fett263 menu edits "Blast Color" by writing BLAST_COLOR_ARG, so each
// value needs the argument ProffieOS assigns to its job (`enum ArgumentName`
// in ProffieOS `styles/edit_mode.h`). Values without one are left alone.

/** ProffieOS `enum ArgumentName`, in order; the first is 1. */
const ARGUMENT_NAMES = [
  'BASE_COLOR_ARG', 'ALT_COLOR_ARG', 'STYLE_OPTION_ARG', 'IGNITION_OPTION_ARG',
  'IGNITION_TIME_ARG', 'IGNITION_DELAY_ARG', 'IGNITION_COLOR_ARG', 'IGNITION_POWER_UP_ARG',
  'BLAST_COLOR_ARG', 'CLASH_COLOR_ARG', 'LOCKUP_COLOR_ARG', 'LOCKUP_POSITION_ARG',
  'DRAG_COLOR_ARG', 'DRAG_SIZE_ARG', 'LB_COLOR_ARG', 'STAB_COLOR_ARG', 'MELT_SIZE_ARG',
  'SWING_COLOR_ARG', 'SWING_OPTION_ARG', 'EMITTER_COLOR_ARG', 'EMITTER_SIZE_ARG',
  'PREON_COLOR_ARG', 'PREON_OPTION_ARG', 'PREON_SIZE_ARG', 'RETRACTION_OPTION_ARG',
  'RETRACTION_TIME_ARG', 'RETRACTION_DELAY_ARG', 'RETRACTION_COLOR_ARG',
  'RETRACTION_COOL_DOWN_ARG', 'POSTOFF_COLOR_ARG', 'OFF_COLOR_ARG', 'OFF_OPTION_ARG',
  'ALT_COLOR2_ARG', 'ALT_COLOR3_ARG', 'STYLE_OPTION2_ARG', 'STYLE_OPTION3_ARG',
  'IGNITION_OPTION2_ARG', 'RETRACTION_OPTION2_ARG',
];

/** Blade colors with no more specific job take these, in order. */
const BLADE_COLOR_ARGS = ['BASE_COLOR_ARG', 'ALT_COLOR_ARG', 'ALT_COLOR2_ARG', 'ALT_COLOR3_ARG'];

/** Argument for the color at each position; null keeps the surrounding job. */
const COLOR_ARGS_BY_POSITION: Record<string, Array<string | null>> = {
  BlastL: ['BLAST_COLOR_ARG'],
  BlastFadeoutL: ['BLAST_COLOR_ARG'],
  OriginalBlastL: ['BLAST_COLOR_ARG'],
  ResponsiveBlastL: ['BLAST_COLOR_ARG'],
  ResponsiveBlastWaveL: ['BLAST_COLOR_ARG'],
  ResponsiveBlastFadeL: ['BLAST_COLOR_ARG'],
  Blast: [null, 'BLAST_COLOR_ARG'],
  BlastFadeout: [null, 'BLAST_COLOR_ARG'],
  OriginalBlast: [null, 'BLAST_COLOR_ARG'],
  SimpleClashL: ['CLASH_COLOR_ARG'],
  LocalizedClashL: ['CLASH_COLOR_ARG'],
  ResponsiveClashL: ['CLASH_COLOR_ARG'],
  SimpleClash: [null, 'CLASH_COLOR_ARG'],
  LocalizedClash: [null, 'CLASH_COLOR_ARG'],
  LockupL: ['LOCKUP_COLOR_ARG', 'DRAG_COLOR_ARG'],
  Lockup: [null, 'LOCKUP_COLOR_ARG', 'DRAG_COLOR_ARG'],
  ResponsiveLockupL: ['LOCKUP_COLOR_ARG'],
  ResponsiveDragL: ['DRAG_COLOR_ARG'],
  ResponsiveLightningBlockL: ['LB_COLOR_ARG'],
  ResponsiveMeltL: ['STAB_COLOR_ARG'],
  ResponsiveStabL: ['STAB_COLOR_ARG'],
  InOutHelperL: [null, 'OFF_COLOR_ARG'],
  InOutHelper: [null, null, null, 'OFF_COLOR_ARG'],
  StyleNormalPtr: [null, 'CLASH_COLOR_ARG', null, null, 'LOCKUP_COLOR_ARG', 'BLAST_COLOR_ARG'],
  StyleRainbowPtr: [null, null, 'CLASH_COLOR_ARG', 'LOCKUP_COLOR_ARG'],
  StyleStrobePtr: [null, 'CLASH_COLOR_ARG'],
};

/** Templates whose job depends on the event or lockup type they name. */
const EVENT_LAYERS = new Set([
  'TransitionEffectL', 'MultiTransitionEffectL', 'TransitionEffect', 'LockupTrL', 'LockupTr', 'AlphaL',
]);

const COLOR_ARG_BY_EVENT: Record<string, string> = {
  EFFECT_BLAST: 'BLAST_COLOR_ARG',
  BlastF: 'BLAST_COLOR_ARG',
  BlastFadeoutF: 'BLAST_COLOR_ARG',
  OriginalBlastF: 'BLAST_COLOR_ARG',
  EFFECT_CLASH: 'CLASH_COLOR_ARG',
  EFFECT_LOCKUP_BEGIN: 'LOCKUP_COLOR_ARG',
  EFFECT_LOCKUP_END: 'LOCKUP_COLOR_ARG',
  EFFECT_STAB: 'STAB_COLOR_ARG',
  EFFECT_PREON: 'PREON_COLOR_ARG',
  EFFECT_IGNITION: 'IGNITION_COLOR_ARG',
  EFFECT_RETRACTION: 'RETRACTION_COLOR_ARG',
  EFFECT_POSTOFF: 'POSTOFF_COLOR_ARG',
  LOCKUP_NORMAL: 'LOCKUP_COLOR_ARG',
  LOCKUP_DRAG: 'DRAG_COLOR_ARG',
  LOCKUP_LIGHTNING_BLOCK: 'LB_COLOR_ARG',
  LOCKUP_MELT: 'STAB_COLOR_ARG',
};

/**
 * Transitions with an `X` twin. Only the twin takes a function as its time:
 * `TrWipe<IgnitionTime<300>>` doesn't compile, `TrWipeX<IgnitionTime<300>>` does.
 */
const TIMED_TRANSITIONS = new Set([
  'TrWipe', 'TrWipeIn', 'TrCenterWipe', 'TrCenterWipeIn', 'TrFade', 'TrSmoothFade',
]);

function withoutNamespace(name: string): string {
  return name.slice(name.lastIndexOf(':') + 1);
}

function argumentName(arg: TemplateNode | undefined): string {
  if (!arg) return '';
  return ARGUMENT_NAMES[Number(arg.name) - 1] ?? withoutNamespace(arg.name);
}

function eventColorArg(n: TemplateNode): string | null {
  const own = COLOR_ARG_BY_EVENT[withoutNamespace(n.name)];
  if (own) return own;
  for (const arg of n.args) {
    const found = eventColorArg(arg);
    if (found) return found;
  }
  return null;
}

/** Black hides or darkens part of a blade; it isn't a color to pick. */
function isBlack(n: TemplateNode): boolean {
  return n.name === 'Black' || (isRgbNode(n) && n.args.every((a) => Number(a.name) === 0));
}

/** Position of the ignition transition; retraction and off color follow it. */
function ignitionIndex(n: TemplateNode): number | null {
  if (n.name === 'InOutTr') return 1;
  if (n.name === 'InOutTrL') return n.args[0]?.name.startsWith('Tr') ? 0 : 1;
  return null;
}

/**
 * Make colors and the ignition and retraction times editable on the saber with
 * Fett263 Edit Mode. The defaults keep the style looking the same.
 *
 * The same color in the same job shares one argument. Other numbers stay
 * plain: most ProffieOS templates only accept a literal there, and the menu
 * has no entry for them.
 */
export function argifyTemplate(root: TemplateNode): TemplateNode {
  /** Argument → its default. Includes the ones already in the template. */
  const used = new Map<string, string>();

  function collect(n: TemplateNode): void {
    if (n.name === 'RgbArg' || n.name === 'IntArg') {
      used.set(argumentName(n.args[0]), JSON.stringify(n.args[1] ?? null));
    } else if (n.name === 'IgnitionTime') {
      used.set('IGNITION_TIME_ARG', '');
    } else if (n.name === 'RetractionTime') {
      used.set('RETRACTION_TIME_ARG', '');
    }
    n.args.forEach(collect);
  }
  collect(root);

  function wrapColor(n: TemplateNode, job: string | null): TemplateNode {
    const value = JSON.stringify(n);
    const choices = job ? [job] : BLADE_COLOR_ARGS;
    const arg =
      choices.find((c) => used.get(c) === value) ?? choices.find((c) => !used.has(c));
    if (!arg) return n;
    used.set(arg, value);
    return node('RgbArg', [node(arg), deepClone(n)]);
  }

  function wrapTime(tr: TemplateNode, arg: string, alias: string): TemplateNode {
    const base = tr.name.replace(/X$/, '');
    if (used.has(arg) || !TIMED_TRANSITIONS.has(base) || !tr.args[0]) return tr;
    // `TrWipeX<Int<300>>` has a function already.
    const time = tr.name === base ? tr.args[0] : tr.args[0].name === 'Int' ? tr.args[0].args[0] : null;
    // 0 would mean "as long as the sound" to IgnitionTime<>.
    if (!time || !isIntegerLiteral(time.name) || Number(time.name) <= 0) return tr;
    used.set(arg, '');
    const rest = tr.args.slice(1).map((a) =>
      tr.name === base && isIntegerLiteral(a.name) ? node('Int', [deepClone(a)]) : a,
    );
    return node(`${base}X`, [node(alias, [deepClone(time)]), ...rest]);
  }

  function visit(n: TemplateNode, job: string | null): TemplateNode {
    if (n.name === 'IntArg' || n.name === 'RgbArg') return n;
    if ((isNamedColor(n.name) && n.args.length === 0) || isRgbNode(n)) {
      return isBlack(n) ? n : wrapColor(n, job);
    }

    const jobs = COLOR_ARGS_BY_POSITION[n.name];
    const eventJob = EVENT_LAYERS.has(n.name) ? eventColorArg(n) : null;
    // These two take the blade underneath as their first argument.
    const hasBase = n.name === 'TransitionEffect' || n.name === 'LockupTr';
    const ignition = ignitionIndex(n);

    const args = n.args.map((arg, i) => {
      if (ignition !== null && i === ignition + 2) return visit(arg, 'OFF_COLOR_ARG');
      return visit(arg, jobs?.[i] ?? (hasBase && i === 0 ? null : eventJob) ?? job);
    });
    if (ignition !== null) {
      const [on, off] = [args[ignition], args[ignition + 1]];
      if (on) args[ignition] = wrapTime(on, 'IGNITION_TIME_ARG', 'IgnitionTime');
      if (off) args[ignition + 1] = wrapTime(off, 'RETRACTION_TIME_ARG', 'RetractionTime');
    }
    return { ...n, args };
  }

  return visit(root, null);
}

/** Whether Argify would change anything. */
export function isArgifiable(root: TemplateNode): boolean {
  return JSON.stringify(argifyTemplate(root)) !== JSON.stringify(root);
}

// ─── 4. Rotate ─

/**
 * Rotate color arguments in a ColorChange<> template.
 *
 * ColorChange<TrInstant, C1, C2, C3>
 *   → ColorChange<TrInstant, C2, C3, C1>    (direction = 1, forward)
 *   → ColorChange<TrInstant, C3, C1, C2>    (direction = -1, backward)
 *
 * For non-ColorChange templates, searches children recursively for the
 * first ColorChange and rotates that.
 *
 * @param root The template tree
 * @param direction +1 for forward rotation, -1 for backward. Default 1.
 * @returns The rotated template, or unchanged if no ColorChange found.
 */
export function rotateTemplate(root: TemplateNode, direction: number = 1): TemplateNode {
  if (root.name === 'ColorChange' || root.name === 'ColorChangeLX') {
    // First arg is the transition, remaining args are colors
    if (root.args.length < 3) return root; // Need transition + at least 2 colors

    const transition = root.args[0];
    const colors = root.args.slice(1);

    if (colors.length <= 1) return root; // Nothing to rotate

    let rotated: TemplateNode[];
    if (direction >= 0) {
      // Forward: C1,C2,C3 → C2,C3,C1
      rotated = [...colors.slice(1), colors[0]];
    } else {
      // Backward: C1,C2,C3 → C3,C1,C2
      rotated = [colors[colors.length - 1], ...colors.slice(0, -1)];
    }

    return {
      ...root,
      args: [deepClone(transition), ...rotated.map(deepClone)],
    };
  }

  // Recursively search children for ColorChange
  let found = false;
  const newArgs = root.args.map((arg) => {
    if (found) return arg;
    if (hasColorChange(arg)) {
      found = true;
      return rotateTemplate(arg, direction);
    }
    return arg;
  });

  if (found) {
    return { ...root, args: newArgs };
  }

  return root;
}

/**
 * Check whether a template contains a rotatable ColorChange node.
 */
export function isRotatable(root: TemplateNode): boolean {
  if ((root.name === 'ColorChange' || root.name === 'ColorChangeLX') && root.args.length >= 3) {
    return true;
  }
  return root.args.some(isRotatable);
}

/** Recursive check for ColorChange presence. */
function hasColorChange(n: TemplateNode): boolean {
  if (n.name === 'ColorChange' || n.name === 'ColorChangeLX') return true;
  return n.args.some(hasColorChange);
}

// ─── Convenience ─

/**
 * Get a summary of which transformations are applicable to the given template.
 */
export function getApplicableTransformations(root: TemplateNode): {
  expand: boolean;
  layerize: boolean;
  argify: boolean;
  rotate: boolean;
} {
  return {
    expand: isExpandable(root),
    layerize: isLayerizable(root),
    argify: isArgifiable(root),
    rotate: isRotatable(root),
  };
}
