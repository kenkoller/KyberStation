import type { FontManifest, SoundCategory } from '@kyberstation/sound';
import type { BladeConfig } from '@kyberstation/engine';
import type { KyberStationDB } from './fontDBSchema';

// ─── Stored record types ───

export interface StoredFont {
  name: string;
  manifest: FontManifest;
  /** category -> ArrayBuffer[] (raw audio data, re-decoded on load) */
  audioData: Record<string, ArrayBuffer[]>;
}

/** A sound the user picked for an effect of a font. */
export interface PickedSound {
  id: string;
  data: ArrayBuffer;
}

/** A recording that says a preset's name, as the WAV that goes on the card. */
export interface NameRecording {
  id: string;
  data: ArrayBuffer;
  savedAt: number;
}

/** What was on a saber before the app put something else on it. */
export interface SaberBackup {
  /** The serial number of its chip. */
  saber: string;
  data: ArrayBuffer;
  savedAt: number;
}

export interface AppSetting {
  key: string;
  value: string;
}

// ─── Font Library types ───

export interface StoredLibraryHandle {
  id: string;
  handle: FileSystemDirectoryHandle;
  displayName: string;
}

export interface LibraryFontEntry {
  name: string;
  format: 'proffie' | 'cfx' | 'generic';
  fileCount: number;
  totalSizeBytes: number;
  categories: Partial<Record<SoundCategory, number>>;
  hasSmoothSwing: boolean;
  smoothSwingPairCount: number;
  completeness: 'complete' | 'partial' | 'minimal';
  missingCategories: string[];
  lastScanned: number;
}

// ─── User Preset types ───

export interface UserPreset {
  id: string;
  name: string;
  description?: string;
  tags: string[];
  config: BladeConfig;
  fontAssociation?: string;
  sourcePresetId?: string;
  createdAt: number;
  updatedAt: number;
  thumbnail?: string;
}

// ─── Database, opened on first use ───

let opening: Promise<KyberStationDB> | null = null;

function openDB(): Promise<KyberStationDB> {
  return (opening ??= import('./fontDBSchema').then(
    (m) => new m.KyberStationDB(),
    (error: unknown) => {
      opening = null;
      throw error;
    },
  ));
}

// ─── Public API ───

/**
 * Persist a sound font's raw audio data to IndexedDB so it survives
 * page reloads. AudioBuffers cannot be cloned into IDB, so callers
 * must provide the underlying ArrayBuffer data.
 */
export async function saveFontToDB(
  name: string,
  manifest: FontManifest,
  audioData: Map<string, ArrayBuffer[]>,
): Promise<void> {
  const record: StoredFont = {
    name,
    manifest,
    audioData: Object.fromEntries(audioData),
  };
  await (await openDB()).fonts.put(record);
  await setLastUsedFontName(name);
}

/**
 * Load a previously-stored font from IndexedDB.
 * Returns null if no font with that name exists.
 */
export async function loadFontFromDB(
  name: string,
): Promise<{ manifest: FontManifest; audioData: Map<string, ArrayBuffer[]> } | null> {
  const record = await (await openDB()).fonts.get(name);
  if (!record) return null;
  return {
    manifest: record.manifest,
    audioData: new Map(Object.entries(record.audioData)),
  };
}

/** List the names of all fonts stored in IndexedDB. */
export async function getStoredFontNames(): Promise<string[]> {
  const keys = await (await openDB()).fonts.toCollection().primaryKeys();
  return keys as string[];
}

/** Delete a stored font by name. */
export async function deleteFontFromDB(name: string): Promise<void> {
  await (await openDB()).fonts.delete(name);
  // If this was the last-used font, clear that setting too
  const last = await getLastUsedFontName();
  if (last === name) {
    await (await openDB()).settings.delete('lastUsedFont');
  }
}

/** Get the name of the most recently used font (or null). */
export async function getLastUsedFontName(): Promise<string | null> {
  const row = await (await openDB()).settings.get('lastUsedFont');
  return row?.value ?? null;
}

/** Record which font was last active. */
export async function setLastUsedFontName(name: string): Promise<void> {
  await (await openDB()).settings.put({ key: 'lastUsedFont', value: name });
}

// ─── Sounds picked for an effect ───

const pickId = (folder: string, part: string) => `${folder.toLowerCase()}/${part}`;

export async function savePickedSound(folder: string, part: string, data: ArrayBuffer): Promise<void> {
  await (await openDB()).pickedSounds.put({ id: pickId(folder, part), data });
}

export async function loadPickedSound(folder: string, part: string): Promise<ArrayBuffer | null> {
  return (await (await openDB()).pickedSounds.get(pickId(folder, part)))?.data ?? null;
}

export async function deletePickedSound(folder: string, part: string): Promise<void> {
  await (await openDB()).pickedSounds.delete(pickId(folder, part));
}

// ─── Recordings of preset names ───

/** Keeps a recording and returns its id. Recordings never change: a new one gets a new id. */
export async function saveNameRecording(data: ArrayBuffer): Promise<string> {
  const id = crypto.randomUUID();
  await (await openDB()).nameRecordings.put({ id, data, savedAt: Date.now() });
  return id;
}

/** A recording from a file, under the id it had. One that is here already stays. */
export async function bringNameRecording(id: string, data: ArrayBuffer): Promise<void> {
  const { nameRecordings } = await openDB();
  if (!(await nameRecordings.get(id))) await nameRecordings.put({ id, data, savedAt: Date.now() });
}

export async function loadNameRecording(id: string): Promise<ArrayBuffer | null> {
  return (await (await openDB()).nameRecordings.get(id))?.data ?? null;
}

/** The ones of `ids` that are in this browser. */
export async function nameRecordingsHere(ids: readonly string[]): Promise<string[]> {
  return (await openDB()).nameRecordings.where('id').anyOf([...ids]).primaryKeys();
}

/** Recordings made before `time`. */
export async function nameRecordingsBefore(time: number): Promise<string[]> {
  return (await openDB()).nameRecordings.where('savedAt').below(time).primaryKeys();
}

export async function deleteNameRecordings(ids: readonly string[]): Promise<void> {
  await (await openDB()).nameRecordings.bulkDelete([...ids]);
}

// ─── Copies of a saber's software ───

export async function saveSaberBackup(saber: string, data: ArrayBuffer): Promise<void> {
  await (await openDB()).saberBackups.put({ saber, data, savedAt: Date.now() });
}

export async function loadSaberBackup(saber: string): Promise<SaberBackup | null> {
  return (await (await openDB()).saberBackups.get(saber)) ?? null;
}

/** When the newest copy was made, or null when there is none. */
export async function lastSaberBackup(): Promise<number | null> {
  return (await (await openDB()).saberBackups.orderBy('savedAt').last())?.savedAt ?? null;
}

// ─── User Preset persistence ───

/** Save or update a user preset in IndexedDB. */
export async function saveUserPresetToDB(preset: UserPreset): Promise<void> {
  await (await openDB()).userPresets.put(preset);
}

/** Load all user presets from IndexedDB. */
export async function getAllUserPresets(): Promise<UserPreset[]> {
  return (await openDB()).userPresets.toArray();
}

/** Delete a user preset by id. */
export async function deleteUserPresetFromDB(id: string): Promise<void> {
  await (await openDB()).userPresets.delete(id);
}

/** Bulk-put user presets (for import). */
export async function bulkPutUserPresets(presets: UserPreset[]): Promise<void> {
  await (await openDB()).userPresets.bulkPut(presets);
}

// ─── Font Library persistence ───

const LIBRARY_HANDLE_ID = 'default';

/** Save the font library directory handle to IndexedDB. */
export async function saveLibraryHandle(
  handle: FileSystemDirectoryHandle,
  displayName: string,
): Promise<void> {
  await (await openDB()).libraryHandles.put({ id: LIBRARY_HANDLE_ID, handle, displayName });
}

/** Load the saved font library directory handle (or null). */
export async function loadLibraryHandle(): Promise<{
  handle: FileSystemDirectoryHandle;
  displayName: string;
} | null> {
  const record = await (await openDB()).libraryHandles.get(LIBRARY_HANDLE_ID);
  if (!record) return null;
  return { handle: record.handle, displayName: record.displayName };
}

/** Clear the saved font library handle. */
export async function clearLibraryHandle(): Promise<void> {
  await (await openDB()).libraryHandles.delete(LIBRARY_HANDLE_ID);
  await (await openDB()).libraryFonts.clear();
}

/** Save scanned library font entries to IndexedDB cache. */
export async function saveLibraryFonts(fonts: LibraryFontEntry[]): Promise<void> {
  await (await openDB()).libraryFonts.clear();
  await (await openDB()).libraryFonts.bulkPut(fonts);
}

/** Load cached library font entries. */
export async function loadLibraryFonts(): Promise<LibraryFontEntry[]> {
  return (await openDB()).libraryFonts.toArray();
}
