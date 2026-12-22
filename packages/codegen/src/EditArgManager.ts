// ─── Edit Mode Argument Index Manager ───
// Tracks argument index allocation for Fett263 Edit Mode.
//
// Argument numbers are ProffieOS's own (`styles/edit_mode.h`, enum
// ArgumentName). The Fett263 menu edits "Blast Color" by writing argument 9,
// so a style that keeps its blast color anywhere else is edited wrongly.
//
// Numbers after the last ProffieOS one are free for our own arguments.

export type ArgType = 'rgb' | 'int';

export interface ArgAllocation {
  index: number;
  type: ArgType;
  label: string;
}

export type EditColorKey =
  | 'baseColor'
  | 'gradientEnd'
  | 'blastColor'
  | 'clashColor'
  | 'lockupColor'
  | 'dragColor'
  | 'lightningColor'
  | 'meltColor'
  | 'stabColor'
  | 'preonColor';

export interface ColorArg {
  index: number;
  /** Constant in ProffieOS `styles/edit_mode.h`. */
  name: string;
  label: string;
  configKey: EditColorKey;
}

/** Color argument assignments for Fett263 Edit Mode */
const STANDARD_COLOR_ARGS: ColorArg[] = [
  { index: 1, name: 'BASE_COLOR_ARG', label: 'Base Color', configKey: 'baseColor' },
  { index: 2, name: 'ALT_COLOR_ARG', label: 'Gradient End', configKey: 'gradientEnd' },
  { index: 9, name: 'BLAST_COLOR_ARG', label: 'Blast Color', configKey: 'blastColor' },
  { index: 10, name: 'CLASH_COLOR_ARG', label: 'Clash Color', configKey: 'clashColor' },
  { index: 11, name: 'LOCKUP_COLOR_ARG', label: 'Lockup Color', configKey: 'lockupColor' },
  { index: 13, name: 'DRAG_COLOR_ARG', label: 'Drag Color', configKey: 'dragColor' },
  { index: 15, name: 'LB_COLOR_ARG', label: 'Lightning Color', configKey: 'lightningColor' },
  // ProffieOS has one argument for both: "Stab / Melt Color".
  { index: 16, name: 'STAB_COLOR_ARG', label: 'Melt Color', configKey: 'meltColor' },
  { index: 16, name: 'STAB_COLOR_ARG', label: 'Stab Color', configKey: 'stabColor' },
  { index: 22, name: 'PREON_COLOR_ARG', label: 'Preon Color', configKey: 'preonColor' },
];

/** First argument after ProffieOS's last (RETRACTION_OPTION2_ARG = 38). */
const FIRST_FREE_ARG = 39;

/** ProffieOS constant for an editable color, e.g. `BASE_COLOR_ARG`. */
export function editColorArgName(configKey: EditColorKey): string {
  const arg = STANDARD_COLOR_ARGS.find((a) => a.configKey === configKey);
  if (!arg) throw new Error(`No Edit Mode argument for ${configKey}`);
  return arg.name;
}

export class EditArgManager {
  private allocations: Map<number, ArgAllocation> = new Map();
  private nextIntArgIndex = FIRST_FREE_ARG;

  constructor() {
    this.reset();
  }

  /**
   * Get the standard RgbArg index for a config color key.
   * Returns undefined if no standard mapping exists.
   */
  getColorArgIndex(configKey: string): number | undefined {
    const std = STANDARD_COLOR_ARGS.find((a) => a.configKey === configKey);
    return std?.index;
  }

  /**
   * Allocate an RgbArg for a color channel.
   * Uses standard index if available, otherwise allocates a new one.
   */
  allocateRgbArg(configKey: string, label?: string): { index: number } {
    const stdIndex = this.getColorArgIndex(configKey);
    const index = stdIndex ?? this.nextIntArgIndex++;
    const argLabel = label ?? STANDARD_COLOR_ARGS.find((a) => a.configKey === configKey)?.label ?? configKey;
    this.allocations.set(index, { index, type: 'rgb', label: argLabel });
    return { index };
  }

  /**
   * Allocate an IntArg for an integer parameter.
   */
  allocateIntArg(label: string): { index: number } {
    const index = this.nextIntArgIndex++;
    this.allocations.set(index, { index, type: 'int', label });
    return { index };
  }

  /**
   * Get all allocated argument indices.
   */
  getUsedIndices(): Map<number, ArgAllocation> {
    return new Map(this.allocations);
  }

  /**
   * Reset all allocations.
   */
  reset(): void {
    this.allocations.clear();
    this.nextIntArgIndex = FIRST_FREE_ARG;
  }
}

export { STANDARD_COLOR_ARGS };
