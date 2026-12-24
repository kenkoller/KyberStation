/**
 * addToQueue — one-click "add current design to card queue" action.
 *
 * The "queue" is the active saber profile's active card config preset
 * list. When a user builds a config.h for their SD card, they pick
 * which presets go on the card. This function snapshots the current
 * bladeStore config and adds it as a new card entry.
 */
import { wholeDesign } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { didProfilesPersist, useSaberProfileStore, type CardPresetEntry } from '@/stores/saberProfileStore';
import { ledColorName } from '@/lib/saberColorNames';
import { styleName } from '@/lib/designNames';
import { sanitizeFontName } from '@/lib/fontNames';
import { toast } from '@/lib/toastManager';

/** Maximum queue size before we warn the user. */
const QUEUE_WARNING_THRESHOLD = 20;

/** What a design is called on the list: its own name, or its color and style when it has none. */
export function generatePresetName(config: BladeConfig): string {
  const own = config.name?.trim();
  if (own) return own;
  return `${ledColorName(config.baseColor)} ${config.style ? styleName(config.style) : 'Custom'}`;
}

/** The same name twice on a list would leave you guessing, so the second gets a number. */
function freeName(name: string, taken: readonly string[]): string {
  let free = name;
  for (let n = 2; taken.includes(free); n++) free = `${name} ${n}`;
  return free;
}

const inOrder = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(inOrder)
    : value !== null && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, inOrder(v)]))
      : value;

const looks = new WeakMap<BladeConfig, string>();

function look(config: BladeConfig): string {
  let text = looks.get(config);
  if (text === undefined) {
    const { name: _name, ledCount: _leds, ...rest } = config;
    text = JSON.stringify(inOrder(rest));
    looks.set(config, text);
  }
  return text;
}

/** Whether two designs look the same. The name and the length of the blade don't count. */
export function sameDesign(a: BladeConfig, b: BladeConfig): boolean {
  return a === b || look(a) === look(b);
}

export interface AddToQueueResult {
  success: boolean;
  /** What it is called on the list. */
  presetName: string;
  presetCount: number;
  profileName: string;
  createdProfile: boolean;
  /** False when the browser refused to store the queue (it lives in memory only). */
  persisted: boolean;
}

/**
 * Snapshot the given config and add it to the active saber profile's
 * active card config. If no profile exists, auto-creates "My Saber".
 *
 * Returns metadata about the operation for the caller to show feedback.
 */
export function addConfigToQueue(design: BladeConfig, source: CardPresetEntry['source'] = { type: 'inline' }): AddToQueueResult {
  const config = wholeDesign(design);
  const store = useSaberProfileStore.getState();

  let createdProfile = false;
  let profile = store.getActiveProfile();

  // Auto-create a profile if none exists
  if (!profile) {
    profile = store.createProfile('My Saber');
    createdProfile = true;
  }

  // Get or default to the first card config
  const cardConfig =
    store.getActiveCardConfig(profile.id) ?? profile.cardConfigs[0];

  if (!cardConfig) {
    // Shouldn't happen — createProfile always makes a "Default" card config
    return { success: false, presetName: '', presetCount: 0, profileName: profile.name, createdProfile, persisted: false };
  }

  const presetName = freeName(generatePresetName(config), cardConfig.entries.map((e) => e.presetName));

  // Build the entry (id + order are set by addCardEntry)
  const entry: Omit<CardPresetEntry, 'id' | 'order'> = {
    presetName,
    fontName: sanitizeFontName(config.name ?? presetName),
    source,
    config: { ...config },
  };

  store.addCardEntry(profile.id, cardConfig.id, entry);

  const newCount = cardConfig.entries.length + 1;

  return {
    success: true,
    presetName,
    presetCount: newCount,
    profileName: profile.name,
    createdProfile,
    persisted: didProfilesPersist(),
  };
}

let said: string | undefined;

/** One message about the list at a time, so adding ten blades in a row doesn't fill the screen. */
export function sayAboutList(text: string): void {
  if (said) toast.remove(said);
  said = toast.success(text);
}

/**
 * High-level action: add current config to queue and show toast feedback.
 * This is the handler for the action bar button.
 */
export function addToQueueWithToast(config: BladeConfig, source?: CardPresetEntry['source']): AddToQueueResult {
  const result = addConfigToQueue(config, source);

  if (!result.success) {
    toast.error("Couldn't add this design to your saber's list");
    return result;
  }

  // The store has already reported a failed save; don't claim success on top.
  if (!result.persisted) return result;

  sayAboutList(`Added "${result.presetName}". Your saber's list has ${result.presetCount} ${result.presetCount === 1 ? 'preset' : 'presets'}`);

  if (result.presetCount > QUEUE_WARNING_THRESHOLD) {
    // Delayed warning so it appears after the success toast
    setTimeout(() => {
      toast.warning(
        "The list is getting long. Open it next to Add to saber to take some off",
      );
    }, 500);
  }

  return result;
}
