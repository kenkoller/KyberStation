import { toast } from '@/lib/toastManager';

const REPEAT_MS = 10_000;
const lastShown = new Map<string, number>();

/**
 * Tell the user that something they see on screen did not reach browser
 * storage. Repeats of the same message are held back for a few seconds, since
 * an edit can trigger many saves.
 */
export function reportSaveFailure(what: string): void {
  const now = Date.now();
  if (now - (lastShown.get(what) ?? -Infinity) < REPEAT_MS) return;
  lastShown.set(what, now);
  toast.error(
    `Couldn't save ${what}. Browser storage is full or blocked, so changes will be lost on reload.`,
  );
}

/** Test hook: forget which messages were shown recently. */
export function __resetSaveFailuresForTesting(): void {
  lastShown.clear();
}
