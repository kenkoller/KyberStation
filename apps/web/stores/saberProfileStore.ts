import { create } from 'zustand';
import { readCrystal, readLayout } from '@/lib/saberSetup';
import { OWN_HILT, savedPreviewSaber, type SavedPreviewSaber } from '@/lib/blade/previewSaber';
import { wholeDesign } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import type { CrystalSetup, SaberLayout } from '@kyberstation/hardware-profiles';
import { forgetOldBattery, oldBattery, readBattery, type SaberBattery } from '@/lib/batteryTypes';
import { readSaberBlade, type SaberBlade } from '@/lib/bladeCatalogue';
import { validateBladeConfig } from '@/lib/bladeConfigIO';
import { reportSaveFailure } from '@/lib/persistFailure';
import { useOwnHiltStore } from './ownHiltStore';
import { activeCard } from '@/lib/activeCard';
import { parseBladeLeds } from '@/lib/bladeLeds';
import { boardLabel, chassisBoard } from '@/lib/boardMatch';
import { showBoardOf } from '@/lib/saberBoard';
import { parseVolume } from '@/lib/saberVolume';
import { readSpokenName, type SpokenName } from '@/lib/spokenNames';
import { parseTapThreshold } from '@/lib/tapSensitivity';
import { toast } from '@/lib/toastManager';

// ─── Card Preset types ───

export interface CardPresetEntry {
  id: string;
  order: number;
  presetName: string;
  fontName: string;
  source:
    | { type: 'builtin'; presetId: string }
    | { type: 'custom'; userPresetId: string }
    | { type: 'inline' };
  config: BladeConfig;
  fontAssociation?: string;
  mixerPreset?: string;
  /** A recording with its name. Only used while the list's `sayNames` is on. */
  spokenName?: SpokenName;
}

export interface CardConfig {
  id: string;
  name: string;
  entries: CardPresetEntry[];
  /** The saber says the name of a preset when it changes to it. */
  sayNames?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OnItsCard {
  /** Folders with a sound font. */
  sounds?: string[];
  /** There is a folder `common`, for sounds every preset shares. */
  common?: boolean;
}

export interface SaberProfile {
  id: string;
  name: string;
  chassisType: string;
  boardType: string;
  cardSize: string;
  /**
   * Reference to a `HardwareProfile.id` in `@kyberstation/hardware-profiles`
   * (e.g. `'stock-proffieboard-v3'`, `'89sabers-v3.9'`). Sentinel value
   * `'custom-paste'` means "use `customPasteConfig` verbatim and only
   * splice in KyberStation's `Preset presets[]` array on export."
   *
   * When undefined, the user has not yet picked a chassis — the
   * export-time guard prompts them before emitting.
   *
   * Distinct from `chassisType` (a free-form descriptive string set by
   * the user for personal notes) and `boardType` (the firmware platform
   * label, e.g. 'Proffie V3').
   */
  hardwareProfileId?: string;
  /**
   * Pasted factory `config.h` text — only meaningful when
   * `hardwareProfileId === 'custom-paste'`. Capped at ~256 KiB during
   * import to bound localStorage growth (a typical ProffieOS config is
   * ~20–80 KiB, so this leaves comfortable headroom).
   *
   * Privacy: same as `notes` / `description` — never serialized into
   * Kyber Code share URLs or generated config.h headers. The pasted
   * text is the user's vendor-specific hardware data and may include
   * their BLE password, custom font references, etc.
   */
  customPasteConfig?: string;
  /** Tap sensitivity for config.h (CLASH_THRESHOLD_G). Unset keeps the chassis's own value. */
  tapThresholdG?: number;
  /** Loudness for config.h (VOLUME). Unset keeps the chassis's own value. */
  volume?: number;
  /** The hilt has a 128 by 32 screen, so config.h has to turn it on. */
  hasScreen?: boolean;
  /** What was on its card the last time the saber or this computer looked. */
  onItsCard?: OnItsCard;
  /**
   * When the software we put on it was built, in the saber's own words. Every
   * build has its own second, so a saber that says this is this one.
   */
  softwareBuilt?: string;
  /** LEDs in the main blade, for config.h. Unset keeps the chassis's own number. */
  bladeLeds?: number;
  /** The blade in it: which one, how long, how many strips. Unset: not told. */
  blade?: SaberBlade;
  /** Its blades and their wires. Unset: one blade. */
  layout?: SaberLayout;
  /** A crystal chamber the chassis's own wiring doesn't have. */
  crystal?: CrystalSetup;
  /** Unset: the usual one. */
  battery?: SaberBattery;
  /** The hilt and blade tube to draw. Unset shows the ones last used. */
  preview?: SavedPreviewSaber;
  /** @deprecated Use cardConfigs instead. Kept for migration. */
  presetEntries: Array<{ id: string; presetName: string; fontName: string; config: BladeConfig; sourcePresetId?: string }>;
  fontAssignments: Record<string, string>;
  cardConfigs: CardConfig[];
  activeCardConfigId: string;
  /**
   * Workbench-private notes. NEVER serialized into Kyber Code share URLs
   * (apps/web/lib/sharePack/kyberGlyph.ts) or generated config.h output
   * (apps/web/lib/configUrl.ts / packages/codegen). Persisted only in
   * localStorage + JSON profile export/import.
   */
  notes: string;
  /**
   * Workbench-private long-form description (e.g. character backstory,
   * build notes, vendor info). Same privacy contract as `notes`: never
   * shipped in Kyber Code or config.h.
   */
  description: string;
  createdAt: string;
  updatedAt: string;
}

interface SaberProfileStore {
  profiles: SaberProfile[];
  activeProfileId: string | null;

  createProfile: (name: string, chassisType?: string, boardType?: string, cardSize?: string) => SaberProfile;
  duplicateProfile: (id: string) => SaberProfile | null;
  deleteProfile: (id: string) => void;
  /** One that was removed, back in its place. */
  putBackProfile: (profile: SaberProfile, at: number, inUse: boolean) => void;
  switchProfile: (id: string) => void;
  updateProfile: (id: string, updates: Partial<Omit<SaberProfile, 'id' | 'createdAt'>>) => void;
  /**
   * Set the chassis (`hardwareProfileId`) on the active saber profile.
   * With no active profile yet, first create one named `newProfileName`
   * and make it active — so the chassis picker and onboarding never
   * dead-end on "create a profile, then come back". Returns the profile
   * that now carries the chassis.
   */
  assignChassis: (hardwareProfileId: string, newProfileName: string) => SaberProfile;
  /**
   * Rename a saber profile. Trims whitespace + caps at 100 chars to match
   * the importProfile guard. No-op if the trimmed name is empty (the UI
   * should revert to the previous name in that case).
   */
  renameProfile: (id: string, name: string) => void;
  /**
   * Update the workbench-private metadata fields on a profile. Both
   * `notes` and `description` are capped at 2000 chars to match the
   * importProfile validator.
   *
   * IMPORTANT: these fields NEVER appear in Kyber Code share URLs or
   * generated config.h output — they're persisted only in localStorage
   * and JSON profile export/import.
   */
  setProfileMeta: (id: string, meta: Partial<{ notes: string; description: string }>) => void;
  exportProfile: (id: string) => string | null;
  importProfile: (json: string) => SaberProfile | null;
  copyPresetsToProfile: (fromId: string, toId: string, presetIds: string[]) => void;
  getActiveProfile: () => SaberProfile | null;

  // Card config actions
  addCardConfig: (profileId: string, name: string) => string;
  deleteCardConfig: (profileId: string, configId: string) => void;
  renameCardConfig: (profileId: string, configId: string, name: string) => void;
  duplicateCardConfig: (profileId: string, configId: string) => string;
  setActiveCardConfig: (profileId: string, configId: string) => void;
  getActiveCardConfig: (profileId: string) => CardConfig | null;
  setSayNames: (profileId: string, configId: string, on: boolean) => void;

  // Card preset entry actions
  addCardEntry: (profileId: string, configId: string, entry: Omit<CardPresetEntry, 'id' | 'order'>) => string;
  removeCardEntry: (profileId: string, configId: string, entryId: string) => void;
  /** Puts a whole list in the place of the one there, in this order. */
  setCardEntries: (profileId: string, configId: string, entries: readonly CardPresetEntry[]) => void;
  updateCardEntry: (profileId: string, configId: string, entryId: string, updates: Partial<Omit<CardPresetEntry, 'id'>>) => void;
  reorderCardEntries: (profileId: string, configId: string, fromIndex: number, toIndex: number) => void;
}

export const STORAGE_KEY = 'kyberstation-saber-profiles';

/** Presets in an imported profile file that `importProfile` has to leave out. */
function countUnusableEntries(data: { presetEntries?: unknown; cardConfigs?: unknown }): number {
  const cards: unknown[] = Array.isArray(data.cardConfigs) ? data.cardConfigs : [];
  // Legacy presetEntries only matter when there are no card configs.
  const lists: unknown[] =
    cards.length > 0
      ? cards.map((c) => (c as { entries?: unknown } | null)?.entries)
      : [data.presetEntries];
  return lists
    .flatMap((list): unknown[] => (Array.isArray(list) ? list : []))
    .filter((e) => !validateBladeConfig((e as { config?: unknown } | null)?.config)).length;
}

/** The hilt and blade of an imported saber. A hilt of its own joins the user's hilts. */
function importedPreview(data: { preview?: unknown; ownHilt?: unknown }): SavedPreviewSaber {
  const preview = savedPreviewSaber(data.preview);
  if (!preview.hilt?.startsWith(OWN_HILT)) return preview;
  const hilt = useOwnHiltStore.getState().bring(data.ownHilt);
  return hilt ? { ...preview, hilt } : preview;
}

function hasConfig(entry: { config?: unknown } | null): boolean {
  return typeof entry?.config === 'object' && entry.config !== null;
}

/**
 * Migrate a profile from older formats. Two concerns layered:
 *   1. Legacy `presetEntries` → modern `cardConfigs` (existing migration).
 *   2. Pre-`description` profiles loaded from localStorage. Default-fills
 *      `notes` + `description` to '' so reads downstream don't see
 *      undefined. Idempotent — running on an already-migrated profile is
 *      a no-op.
 */
function migrateProfile(profile: SaberProfile): SaberProfile {
  // Default-fill workbench-private string fields for older persisted state.
  // Use `??` so empty string '' doesn't get rewritten on every load.
  const withDefaults: SaberProfile = {
    ...profile,
    notes: profile.notes ?? '',
    description: profile.description ?? '',
  };

  if (withDefaults.cardConfigs && withDefaults.cardConfigs.length > 0) {
    // Older versions stored imported entries whose config was null, which
    // crashes every panel that lists them. Drop those, keep the rest.
    return {
      ...withDefaults,
      cardConfigs: withDefaults.cardConfigs.map((cc) =>
        cc.entries.every(hasConfig) ? cc : { ...cc, entries: cc.entries.filter(hasConfig) },
      ),
    };
  }

  // Build card entries from legacy presetEntries
  const entries: CardPresetEntry[] = (withDefaults.presetEntries ?? []).filter(hasConfig).map((e, i) => ({
    id: crypto.randomUUID(),
    order: i,
    presetName: e.presetName,
    fontName: e.fontName || withDefaults.fontAssignments?.[e.id] || '',
    source: e.sourcePresetId
      ? { type: 'builtin' as const, presetId: e.sourcePresetId }
      : { type: 'inline' as const },
    config: e.config,
    fontAssociation: withDefaults.fontAssignments?.[e.id],
  }));

  const configId = crypto.randomUUID();
  const defaultConfig: CardConfig = {
    id: configId,
    name: 'Default',
    entries,
    createdAt: withDefaults.createdAt,
    updatedAt: withDefaults.updatedAt,
  };

  return {
    ...withDefaults,
    cardConfigs: [defaultConfig],
    activeCardConfigId: configId,
  };
}

function loadFromStorage(): { profiles: SaberProfile[]; activeProfileId: string | null } {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const data = JSON.parse(stored);
      if (Array.isArray(data.profiles)) {
        const old = oldBattery();
        const profiles: SaberProfile[] = data.profiles.map(migrateProfile).map((p: SaberProfile) => (old && !p.battery ? { ...p, battery: old } : p));
        if (old && profiles.length > 0) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, profiles }));
          forgetOldBattery();
        }
        return { profiles, activeProfileId: data.activeProfileId ?? null };
      }
    }
  } catch { /* ignore */ }
  return { profiles: [], activeProfileId: null };
}

let lastSaveOk = true;

/** Whether the latest profile change reached browser storage. */
export function didProfilesPersist(): boolean {
  return lastSaveOk;
}

function saveToStorage(profiles: SaberProfile[], activeProfileId: string | null) {
  if (typeof window === 'undefined' && typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ profiles, activeProfileId }));
    lastSaveOk = true;
  } catch {
    lastSaveOk = false;
    reportSaveFailure('your saber profiles');
  }
}

const initial = loadFromStorage();

export const useSaberProfileStore = create<SaberProfileStore>((set, get) => ({
  profiles: initial.profiles,
  activeProfileId: initial.activeProfileId,

  createProfile: (name, chassisType = '', boardType = 'Proffie V3', cardSize = '16GB') => {
    const configId = crypto.randomUUID();
    const battery = oldBattery();
    if (battery) forgetOldBattery();
    const profile: SaberProfile = {
      id: crypto.randomUUID(),
      name,
      chassisType: chassisType,
      boardType,
      cardSize,
      presetEntries: [],
      fontAssignments: {},
      cardConfigs: [{
        id: configId,
        name: 'Default',
        entries: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }],
      activeCardConfigId: configId,
      ...(battery && { battery }),
      notes: '',
      description: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    set((state) => {
      const profiles = [...state.profiles, profile];
      const activeProfileId = state.activeProfileId ?? profile.id;
      saveToStorage(profiles, activeProfileId);
      return { profiles, activeProfileId };
    });
    return profile;
  },

  duplicateProfile: (id) => {
    const source = get().profiles.find((p) => p.id === id);
    if (!source) return null;
    const newConfigId = crypto.randomUUID();
    const profile: SaberProfile = {
      ...source,
      id: crypto.randomUUID(),
      name: `${source.name} (Copy)`,
      presetEntries: source.presetEntries.map((e) => ({ ...e, id: crypto.randomUUID() })),
      cardConfigs: source.cardConfigs.map((cc, i) => {
        const ccId = i === 0 ? newConfigId : crypto.randomUUID();
        return {
          ...cc,
          id: ccId,
          entries: cc.entries.map((e) => ({ ...e, id: crypto.randomUUID() })),
        };
      }),
      activeCardConfigId: newConfigId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    set((state) => {
      const profiles = [...state.profiles, profile];
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    });
    return profile;
  },

  deleteProfile: (id) => {
    set((state) => {
      const profiles = state.profiles.filter((p) => p.id !== id);
      const activeProfileId = state.activeProfileId === id
        ? (profiles[0]?.id ?? null)
        : state.activeProfileId;
      saveToStorage(profiles, activeProfileId);
      return { profiles, activeProfileId };
    });
    showBoardOf(get().getActiveProfile() ?? undefined);
  },

  putBackProfile: (profile, at, inUse) => {
    set((state) => {
      if (state.profiles.some((p) => p.id === profile.id)) return state;
      const profiles = [...state.profiles.slice(0, at), profile, ...state.profiles.slice(at)];
      const activeProfileId = inUse || state.activeProfileId === null ? profile.id : state.activeProfileId;
      saveToStorage(profiles, activeProfileId);
      return { profiles, activeProfileId };
    });
    showBoardOf(get().getActiveProfile() ?? undefined);
  },

  switchProfile: (id) => {
    set((state) => {
      saveToStorage(state.profiles, id);
      return { activeProfileId: id };
    });
    showBoardOf(get().getActiveProfile() ?? undefined);
  },

  updateProfile: (id, updates) =>
    set((state) => {
      const profiles = state.profiles.map((p) =>
        p.id === id ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p,
      );
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  assignChassis: (hardwareProfileId, newProfileName) => {
    let target = get().getActiveProfile();
    if (!target) {
      const board = chassisBoard(hardwareProfileId);
      target = get().createProfile(newProfileName, '', board ? boardLabel(board) : undefined);
      // createProfile only activates the new profile when no id is set; a
      // stale activeProfileId (deleted profile) would otherwise win.
      if (get().activeProfileId !== target.id) get().switchProfile(target.id);
    }
    get().updateProfile(target.id, { hardwareProfileId });
    return get().profiles.find((p) => p.id === target!.id) ?? { ...target, hardwareProfileId };
  },

  renameProfile: (id, name) =>
    set((state) => {
      const trimmed = name.trim().slice(0, 100);
      if (!trimmed) return state;
      const profiles = state.profiles.map((p) =>
        p.id === id ? { ...p, name: trimmed, updatedAt: new Date().toISOString() } : p,
      );
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  setProfileMeta: (id, meta) =>
    set((state) => {
      // Cap each field at 2000 chars to match importProfile's validator.
      // The cap is large enough for verbose descriptions while still
      // bounding localStorage growth.
      const safeMeta: Partial<Pick<SaberProfile, 'notes' | 'description'>> = {};
      if (typeof meta.notes === 'string') safeMeta.notes = meta.notes.slice(0, 2000);
      if (typeof meta.description === 'string') safeMeta.description = meta.description.slice(0, 2000);
      const profiles = state.profiles.map((p) =>
        p.id === id ? { ...p, ...safeMeta, updatedAt: new Date().toISOString() } : p,
      );
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  exportProfile: (id) => {
    const profile = get().profiles.find((p) => p.id === id);
    if (!profile) return null;
    // A hilt the user built lives in this browser, so it has to go along.
    const ownHilt = useOwnHiltStore.getState().hilts.find((h) => h.id === profile.preview?.hilt);
    return JSON.stringify({ ...profile, ownHilt }, null, 2);
  },

  importProfile: (json) => {
    try {
      const data = JSON.parse(json);
      if (typeof data.name !== 'string' || !data.name.trim()) return null;
      // Accept profiles with presetEntries (old) or cardConfigs (new)
      if (!Array.isArray(data.presetEntries) && !Array.isArray(data.cardConfigs)) return null;

      const unusable = countUnusableEntries(data);
      if (unusable > 0) {
        toast.warning(`Skipped ${unusable} preset(s) with missing or damaged blade settings`);
      }

      const configId = crypto.randomUUID();
      // Build a clean profile from validated fields only (no blind spread)
      const profile: SaberProfile = {
        id: crypto.randomUUID(),
        name: String(data.name).slice(0, 100),
        chassisType: typeof data.chassisType === 'string' ? data.chassisType.slice(0, 100) : '',
        boardType: typeof data.boardType === 'string' ? data.boardType.slice(0, 50) : 'Proffie V3',
        cardSize: typeof data.cardSize === 'string' ? data.cardSize : '16GB',
        hardwareProfileId:
          typeof data.hardwareProfileId === 'string' && data.hardwareProfileId.length <= 64
            ? data.hardwareProfileId
            : undefined,
        customPasteConfig:
          typeof data.customPasteConfig === 'string' && data.customPasteConfig.length <= 262144
            ? data.customPasteConfig
            : undefined,
        tapThresholdG: parseTapThreshold(data.tapThresholdG),
        volume: parseVolume(data.volume),
        hasScreen: data.hasScreen === true || undefined,
        bladeLeds: parseBladeLeds(data.bladeLeds),
        blade: readSaberBlade(data.blade),
        layout: readLayout(data.layout),
        crystal: readCrystal(data.crystal),
        battery: readBattery(data.battery),
        preview: data.preview ? importedPreview(data) : undefined,
        presetEntries: Array.isArray(data.presetEntries)
          ? data.presetEntries
              .filter((e: Record<string, unknown>) => typeof e === 'object' && e !== null && 'presetName' in e && validateBladeConfig(e.config))
              .slice(0, 200)
          : [],
        fontAssignments: typeof data.fontAssignments === 'object' && data.fontAssignments !== null && !Array.isArray(data.fontAssignments)
          ? data.fontAssignments as Record<string, string>
          : {},
        cardConfigs: Array.isArray(data.cardConfigs) && data.cardConfigs.length > 0
          ? data.cardConfigs
              .filter((c: unknown): c is CardConfig =>
                typeof c === 'object' && c !== null &&
                typeof (c as Record<string, unknown>).id === 'string' &&
                typeof (c as Record<string, unknown>).name === 'string' &&
                Array.isArray((c as Record<string, unknown>).entries),
              )
              .slice(0, 50)
              .map((c: CardConfig) => ({
                ...c,
                name: String(c.name).slice(0, 100),
                sayNames: c.sayNames === true || undefined,
                entries: Array.isArray(c.entries)
                  ? c.entries
                      .filter((e: unknown): e is CardPresetEntry =>
                        typeof e === 'object' && e !== null &&
                        typeof (e as Record<string, unknown>).id === 'string' &&
                        typeof (e as Record<string, unknown>).presetName === 'string' &&
                        validateBladeConfig((e as Record<string, unknown>).config),
                      )
                      .slice(0, 200)
                      .map((e) => ({ ...e, fontName: typeof e.fontName === 'string' ? e.fontName : '', spokenName: readSpokenName(e.spokenName) }))
                  : [],
              }))
          : [{
              id: configId,
              name: 'Default',
              entries: [],
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }],
        activeCardConfigId: typeof data.activeCardConfigId === 'string'
          ? data.activeCardConfigId
          : configId,
        notes: typeof data.notes === 'string' ? data.notes.slice(0, 2000) : '',
        description: typeof data.description === 'string' ? data.description.slice(0, 2000) : '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      // Run migration to populate cardConfigs from legacy presetEntries
      const migrated = migrateProfile(profile);
      set((state) => {
        const profiles = [...state.profiles, migrated];
        saveToStorage(profiles, state.activeProfileId);
        return { profiles };
      });
      return migrated;
    } catch {
      return null;
    }
  },

  copyPresetsToProfile: (fromId, toId, presetIds) =>
    set((state) => {
      const source = state.profiles.find((p) => p.id === fromId);
      if (!source) return state;
      const copies = activeCard(source)?.entries.filter((e) => presetIds.includes(e.id)) ?? [];
      const now = new Date().toISOString();
      const profiles = state.profiles.map((p) => {
        const card = activeCard(p);
        if (p.id !== toId || !card) return p;
        const entries = [
          ...card.entries,
          ...copies.map((e, i) => ({ ...e, id: crypto.randomUUID(), order: card.entries.length + i })),
        ];
        return { ...p, cardConfigs: p.cardConfigs.map((c) => (c === card ? { ...c, entries, updatedAt: now } : c)), updatedAt: now };
      });
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  getActiveProfile: () => {
    const state = get();
    return state.profiles.find((p) => p.id === state.activeProfileId) ?? null;
  },

  // ─── Card Config actions ───

  addCardConfig: (profileId, name) => {
    const configId = crypto.randomUUID();
    set((state) => {
      const profiles = state.profiles.map((p) =>
        p.id === profileId
          ? {
              ...p,
              cardConfigs: [
                ...p.cardConfigs,
                {
                  id: configId,
                  name,
                  entries: [],
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                },
              ],
              updatedAt: new Date().toISOString(),
            }
          : p,
      );
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    });
    return configId;
  },

  deleteCardConfig: (profileId, configId) =>
    set((state) => {
      const profiles = state.profiles.map((p) => {
        if (p.id !== profileId) return p;
        const configs = p.cardConfigs.filter((c) => c.id !== configId);
        if (configs.length === 0) return p; // Don't delete last config
        const activeCardConfigId =
          p.activeCardConfigId === configId
            ? configs[0].id
            : p.activeCardConfigId;
        return { ...p, cardConfigs: configs, activeCardConfigId, updatedAt: new Date().toISOString() };
      });
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  renameCardConfig: (profileId, configId, name) =>
    set((state) => {
      const profiles = state.profiles.map((p) =>
        p.id === profileId
          ? {
              ...p,
              cardConfigs: p.cardConfigs.map((c) =>
                c.id === configId
                  ? { ...c, name, updatedAt: new Date().toISOString() }
                  : c,
              ),
              updatedAt: new Date().toISOString(),
            }
          : p,
      );
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  duplicateCardConfig: (profileId, configId) => {
    const newId = crypto.randomUUID();
    set((state) => {
      const profiles = state.profiles.map((p) => {
        if (p.id !== profileId) return p;
        const source = p.cardConfigs.find((c) => c.id === configId);
        if (!source) return p;
        const dup: CardConfig = {
          ...source,
          id: newId,
          name: `${source.name} (Copy)`,
          entries: source.entries.map((e) => ({ ...e, id: crypto.randomUUID() })),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return { ...p, cardConfigs: [...p.cardConfigs, dup], updatedAt: new Date().toISOString() };
      });
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    });
    return newId;
  },

  setActiveCardConfig: (profileId, configId) =>
    set((state) => {
      const profiles = state.profiles.map((p) =>
        p.id === profileId
          ? { ...p, activeCardConfigId: configId, updatedAt: new Date().toISOString() }
          : p,
      );
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  getActiveCardConfig: (profileId) => {
    const profile = get().profiles.find((p) => p.id === profileId);
    if (!profile) return null;
    return profile.cardConfigs.find((c) => c.id === profile.activeCardConfigId) ?? profile.cardConfigs[0] ?? null;
  },

  setSayNames: (profileId, configId, on) =>
    set((state) => {
      const updatedAt = new Date().toISOString();
      const profiles = state.profiles.map((p) =>
        p.id === profileId
          ? { ...p, cardConfigs: p.cardConfigs.map((c) => (c.id === configId ? { ...c, sayNames: on || undefined, updatedAt } : c)), updatedAt }
          : p,
      );
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  // ─── Card Preset Entry actions ───

  addCardEntry: (profileId, configId, entry) => {
    const entryId = crypto.randomUUID();
    set((state) => {
      const profiles = state.profiles.map((p) => {
        if (p.id !== profileId) return p;
        return {
          ...p,
          cardConfigs: p.cardConfigs.map((c) => {
            if (c.id !== configId) return c;
            const order = c.entries.length;
            return {
              ...c,
              entries: [...c.entries, { ...entry, config: wholeDesign(entry.config), id: entryId, order }],
              updatedAt: new Date().toISOString(),
            };
          }),
          updatedAt: new Date().toISOString(),
        };
      });
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    });
    return entryId;
  },

  removeCardEntry: (profileId, configId, entryId) =>
    set((state) => {
      const profiles = state.profiles.map((p) => {
        if (p.id !== profileId) return p;
        return {
          ...p,
          cardConfigs: p.cardConfigs.map((c) => {
            if (c.id !== configId) return c;
            const entries = c.entries
              .filter((e) => e.id !== entryId)
              .map((e, i) => ({ ...e, order: i }));
            return { ...c, entries, updatedAt: new Date().toISOString() };
          }),
          updatedAt: new Date().toISOString(),
        };
      });
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  setCardEntries: (profileId, configId, next) =>
    set((state) => {
      const updatedAt = new Date().toISOString();
      const entries = next.map((e, order) => ({ ...e, order, config: wholeDesign(e.config) }));
      const profiles = state.profiles.map((p) =>
        p.id === profileId
          ? { ...p, cardConfigs: p.cardConfigs.map((c) => (c.id === configId ? { ...c, entries, updatedAt } : c)), updatedAt }
          : p,
      );
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  updateCardEntry: (profileId, configId, entryId, updates) =>
    set((state) => {
      const profiles = state.profiles.map((p) => {
        if (p.id !== profileId) return p;
        return {
          ...p,
          cardConfigs: p.cardConfigs.map((c) => {
            if (c.id !== configId) return c;
            return {
              ...c,
              entries: c.entries.map((e) =>
                e.id === entryId ? { ...e, ...updates, config: wholeDesign(updates.config ?? e.config) } : e,
              ),
              updatedAt: new Date().toISOString(),
            };
          }),
          updatedAt: new Date().toISOString(),
        };
      });
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),

  reorderCardEntries: (profileId, configId, fromIndex, toIndex) =>
    set((state) => {
      const profiles = state.profiles.map((p) => {
        if (p.id !== profileId) return p;
        return {
          ...p,
          cardConfigs: p.cardConfigs.map((c) => {
            if (c.id !== configId) return c;
            const entries = [...c.entries];
            const [moved] = entries.splice(fromIndex, 1);
            entries.splice(toIndex, 0, moved);
            return {
              ...c,
              entries: entries.map((e, i) => ({ ...e, order: i })),
              updatedAt: new Date().toISOString(),
            };
          }),
          updatedAt: new Date().toISOString(),
        };
      });
      saveToStorage(profiles, state.activeProfileId);
      return { profiles };
    }),
}));
