// Which element has the keyboard? Global `keydown` listeners use these to
// leave a key to the control that is focused.

/** Inputs that don't take text, so editing keys mean nothing to them. */
const NON_TEXT_INPUT_TYPES = new Set([
  'button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit',
]);

/** Any form field. Single-key shortcuts stay out of its way. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) return true;
  if (target instanceof HTMLTextAreaElement) return true;
  if (target instanceof HTMLSelectElement) return true;
  if (target.isContentEditable) return true;
  return false;
}

/**
 * A field where the user edits text, so Backspace and Cmd/Ctrl+Z belong to
 * it. Sliders and checkboxes don't count: Cmd+Z right after dragging a
 * slider should still undo the design change.
 */
export function isTextEntryTarget(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUT_TYPES.has(target.type);
  return isTypingTarget(target) && !(target instanceof HTMLSelectElement);
}

const SPACE_ACTIVATED =
  'button, select, summary, a[href], [role="button"], [role="link"], [role="checkbox"], ' +
  '[role="switch"], [role="radio"], [role="tab"], [role="option"], [role="menuitem"]';

/** A focused control that the Space key activates natively or by ARIA convention. */
export function isSpaceActivatedTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.matches(SPACE_ACTIVATED);
}
