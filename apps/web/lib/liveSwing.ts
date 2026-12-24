// The swing the preview is really making: the slider, Auto-Swing and dragging
// the blade all end up in the engine. The graphs read it each frame.

let source: (() => number) | null = null;

export function setSwingSource(read: (() => number) | null): void {
  source = read;
}

/** 0 (still) to 1 (full swing). */
export function liveSwing(): number {
  return Math.max(0, Math.min(1, source?.() ?? 0));
}
