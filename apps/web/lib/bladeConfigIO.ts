import { designOfBlade, updateAir, wholeDesign } from '@kyberstation/codegen';
import type { BladeConfig, RGB } from '@kyberstation/engine';
import type { UserPreset } from '@/lib/fontDB';
import type { CardConfig } from '@/stores/saberProfileStore';
import { LATEST_VERSION } from '@/lib/version';

const SCHEMA_ID = 'kyberstation-config';
const SCHEMA_VERSION = 1;

interface BladeConfigFile {
  $schema: string;
  version: number;
  config: BladeConfig;
  exportedAt: string;
  exportedFrom: string;
}

// ─── Validation ───

function isRGB(val: unknown): val is RGB {
  if (typeof val !== 'object' || val === null) return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.r === 'number' && obj.r >= 0 && obj.r <= 255 &&
    typeof obj.g === 'number' && obj.g >= 0 && obj.g <= 255 &&
    typeof obj.b === 'number' && obj.b >= 0 && obj.b <= 255
  );
}

export function validateBladeConfig(obj: unknown): obj is BladeConfig {
  if (typeof obj !== 'object' || obj === null) return false;
  const c = obj as Record<string, unknown>;

  // Required RGB colors
  if (!isRGB(c.baseColor)) return false;
  if (!isRGB(c.clashColor)) return false;
  if (!isRGB(c.lockupColor)) return false;
  if (!isRGB(c.blastColor)) return false;

  // Required strings
  if (typeof c.style !== 'string') return false;
  if (typeof c.ignition !== 'string') return false;
  if (typeof c.retraction !== 'string') return false;

  // Required numbers
  if (typeof c.ignitionMs !== 'number' || c.ignitionMs < 0) return false;
  if (typeof c.retractionMs !== 'number' || c.retractionMs < 0) return false;
  if (typeof c.shimmer !== 'number' || c.shimmer < 0 || c.shimmer > 1) return false;
  if (typeof c.ledCount !== 'number' || c.ledCount < 1 || !Number.isInteger(c.ledCount)) return false;

  // Optional RGB colors
  if (c.edgeColor !== undefined && !isRGB(c.edgeColor)) return false;
  if (c.gradientEnd !== undefined && !isRGB(c.gradientEnd)) return false;
  if (c.dragColor !== undefined && !isRGB(c.dragColor)) return false;
  if (c.meltColor !== undefined && !isRGB(c.meltColor)) return false;
  if (c.lightningColor !== undefined && !isRGB(c.lightningColor)) return false;

  // Optional: part of the blade, other blades, crystal
  if (c.litPart !== undefined && (typeof c.litPart !== 'number' || !(c.litPart > 0 && c.litPart <= 1))) return false;
  for (const part of [c.crystal, c.otherBlades]) {
    if (part === undefined) continue;
    if (typeof part !== 'object' || part === null) return false;
    const { color } = part as { color?: unknown };
    if (color !== undefined && !isRGB(color)) return false;
  }

  if (c.otherBlades !== undefined && !validOtherBlades(c as BladeConfig)) return false;

  // Words in the air: its details are read with care wherever they are used (codegen's readyAir)
  if (c.air !== undefined && !isRecord(c.air)) return false;

  // Optional name
  if (c.name !== undefined && typeof c.name !== 'string') return false;

  // Every phase has to be a whole design too
  if (c.phases !== undefined) {
    if (!Array.isArray(c.phases)) return false;
    for (const phase of c.phases as unknown[]) {
      const look = (phase as { look?: unknown } | null)?.look;
      if (typeof look !== 'object' || look === null) return false;
      if (!validateBladeConfig({ ...c, ...look, phases: undefined })) return false;
    }
  }

  return true;
}

const isRecord = (val: unknown): val is Record<string, unknown> => typeof val === 'object' && val !== null && !Array.isArray(val);
const isStart = (val: unknown): boolean =>
  isRecord(val) && (val.delayMs === undefined || typeof val.delayMs === 'number') && (val.afterMain === undefined || typeof val.afterMain === 'boolean');

/** No saber has more than two blades besides its main one. */
const MOST_OWN_LOOKS = 2;

/** The looks of the other blades have to be whole designs as well. */
function validOtherBlades(config: BladeConfig): boolean {
  const { own, editing, main, ...start } = config.otherBlades as Record<string, unknown>;
  if (!isStart(start)) return false;
  // Saved while another blade was being edited: what counts is the design with the main blade on top.
  if (editing !== undefined || main !== undefined) {
    return typeof editing === 'number' && isRecord(main) && validateBladeConfig(wholeDesign(config));
  }
  if (own === undefined) return true;
  if (!Array.isArray(own) || own.length > MOST_OWN_LOOKS) return false;
  return own.every((entry: unknown, i) => {
    if (entry === null) return true;
    if (!isRecord(entry) || (entry.start !== undefined && !isStart(entry.start))) return false;
    return entry.look === undefined || (isRecord(entry.look) && validateBladeConfig(designOfBlade(config, i + 1)));
  });
}

// ─── Serialization ───

export function serializeConfig(config: BladeConfig): string {
  const file: BladeConfigFile = {
    $schema: SCHEMA_ID,
    version: SCHEMA_VERSION,
    config: wholeDesign(config),
    exportedAt: new Date().toISOString(),
    exportedFrom: `KyberStation v${LATEST_VERSION}`,
  };
  return JSON.stringify(file, null, 2);
}

export function deserializeConfig(json: string): BladeConfig {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid JSON');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Expected a JSON object');
  }

  const file = parsed as Record<string, unknown>;

  // Accept either a BladeConfigFile envelope or a raw BladeConfig
  let config: unknown;
  if (file.$schema === SCHEMA_ID && file.config !== undefined) {
    config = file.config;
  } else {
    // Try treating the whole object as a BladeConfig directly
    config = file;
  }

  if (!validateBladeConfig(config)) {
    throw new Error('Invalid blade configuration: missing or malformed fields');
  }

  return updateAir(wholeDesign(config));
}

// ─── File I/O ───

export function downloadConfigAsFile(config: BladeConfig): void {
  const json = serializeConfig(config);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(config.name ?? 'blade-style').replace(/\s+/g, '_')}.kyberstation.json`;
  a.click();
  URL.revokeObjectURL(url);
}

const MAX_CONFIG_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export function readConfigFromFile(file: File): Promise<BladeConfig> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_CONFIG_FILE_SIZE) {
      reject(new Error(`File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max 5 MB.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const config = deserializeConfig(reader.result as string);
        resolve(config);
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

// ─── Collection Import/Export ───

const COLLECTION_SCHEMA = 'kyberstation-collection';
const COLLECTION_VERSION = 1;

interface CollectionFile {
  $schema: string;
  version: number;
  presets: UserPreset[];
  exportedAt: string;
  exportedFrom: string;
}

export function serializeCollection(presets: UserPreset[]): string {
  const file: CollectionFile = {
    $schema: COLLECTION_SCHEMA,
    version: COLLECTION_VERSION,
    presets,
    exportedAt: new Date().toISOString(),
    exportedFrom: `KyberStation v${LATEST_VERSION}`,
  };
  return JSON.stringify(file, null, 2);
}

const MAX_COLLECTION_FILE_SIZE = 50 * 1024 * 1024; // 50 MB: each preset carries a picture
const MAX_IMPORTED_LEDS = 1000;

const text = (value: unknown, max: number): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;
const when = (value: unknown): number =>
  typeof value === 'number' && value > 0 && value <= Date.now() ? value : Date.now();

/** Keep only what we understand of one preset, or null when it can't be used. */
function readPreset(value: unknown): UserPreset | null {
  if (typeof value !== 'object' || value === null) return null;
  const p = value as Record<string, unknown>;
  const name = text(p.name, 200);
  if (!name || !validateBladeConfig(p.config) || p.config.ledCount > MAX_IMPORTED_LEDS) return null;
  const tags = Array.isArray(p.tags) ? p.tags : [];
  return {
    id: text(p.id, 100) ?? '',
    name,
    description: text(p.description, 2000),
    tags: tags.flatMap((t) => text(t, 60) ?? []).slice(0, 50),
    config: p.config,
    fontAssociation: text(p.fontAssociation, 200),
    sourcePresetId: text(p.sourcePresetId, 200),
    createdAt: when(p.createdAt),
    updatedAt: when(p.updatedAt),
    // A picture made by us, never an address that would be fetched.
    thumbnail:
      typeof p.thumbnail === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(p.thumbnail)
        ? p.thumbnail
        : undefined,
  };
}

/** Read an exported file. `skipped` counts the entries that were damaged. */
export function parseCollection(json: string): { presets: UserPreset[]; skipped: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid JSON');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Expected a JSON object');
  }

  const file = parsed as Record<string, unknown>;

  if (file.$schema !== COLLECTION_SCHEMA || !Array.isArray(file.presets)) {
    throw new Error('Not a valid KyberStation collection file');
  }

  const presets = (file.presets as unknown[]).flatMap((p) => readPreset(p) ?? []);
  return { presets, skipped: file.presets.length - presets.length };
}

export function downloadCollection(presets: UserPreset[], filename?: string): void {
  const json = serializeCollection(presets);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename ?? `presets.kyberstation-collection.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function readCollectionFile(file: File): Promise<{ presets: UserPreset[]; skipped: number }> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_COLLECTION_FILE_SIZE) {
      reject(new Error(`File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max 50 MB.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        resolve(parseCollection(reader.result as string));
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

// ─── Card Preset Template Export/Import ───

const CARD_TEMPLATE_SCHEMA = 'kyberstation-card';
const CARD_TEMPLATE_VERSION = 1;

interface CardTemplateFile {
  $schema: string;
  version: number;
  name: string;
  entries: Array<{
    presetName: string;
    fontName: string;
    config: BladeConfig;
    source: { type: string; presetId?: string; userPresetId?: string };
  }>;
  exportedAt: string;
  exportedFrom: string;
}

export function serializeCardTemplate(cardConfig: CardConfig): string {
  const file: CardTemplateFile = {
    $schema: CARD_TEMPLATE_SCHEMA,
    version: CARD_TEMPLATE_VERSION,
    name: cardConfig.name,
    entries: cardConfig.entries.map((e) => ({
      presetName: e.presetName,
      fontName: e.fontName,
      config: e.config,
      source: e.source,
    })),
    exportedAt: new Date().toISOString(),
    exportedFrom: `KyberStation v${LATEST_VERSION}`,
  };
  return JSON.stringify(file, null, 2);
}

export function deserializeCardTemplate(json: string): { name: string; entries: CardTemplateFile['entries'] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Invalid JSON');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Expected a JSON object');
  }

  const file = parsed as Record<string, unknown>;
  if (file.$schema !== CARD_TEMPLATE_SCHEMA || !Array.isArray(file.entries)) {
    throw new Error('Not a valid KyberStation card template file');
  }

  const entries = (file.entries as unknown[]).filter((e): e is CardTemplateFile['entries'][0] => {
    if (typeof e !== 'object' || e === null) return false;
    const obj = e as Record<string, unknown>;
    return typeof obj.presetName === 'string' && typeof obj.fontName === 'string' && validateBladeConfig(obj.config);
  });

  return {
    name: typeof file.name === 'string' ? file.name : 'Imported Template',
    entries,
  };
}

export function downloadCardTemplate(cardConfig: CardConfig, filename?: string): void {
  const json = serializeCardTemplate(cardConfig);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename ?? `${cardConfig.name.replace(/\s+/g, '_')}.kyberstation-card.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function readCardTemplateFile(file: File): Promise<{ name: string; entries: CardTemplateFile['entries'] }> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_CONFIG_FILE_SIZE) {
      reject(new Error(`File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max 5 MB.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const result = deserializeCardTemplate(reader.result as string);
        resolve(result);
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}
