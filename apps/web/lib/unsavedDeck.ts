let unsaved = false;

/** Kept up to date by the deck editor while it is on screen. */
export function setUnsavedDeck(value: boolean): void {
  unsaved = value;
}

/** Ask before closing a window that would throw away changes to the card's presets. */
export function mayDropDeck(): boolean {
  return !unsaved || window.confirm('Your changes are not saved to the card yet. Close and lose them?');
}
