import { isNameFolder, splitNameFolder } from './spokenNames';
import type { BoardId } from './zipExporter';

// ─── Types ───

export interface DetectedBoard {
  boardId: BoardId;
  confidence: 'high' | 'medium' | 'low';
  evidence: string[];
}

export interface ExistingPreset {
  name: string;
  fontFolder: string;
}

// ─── File System Helpers ───

async function fileExists(
  dirHandle: FileSystemDirectoryHandle,
  fileName: string,
): Promise<boolean> {
  try {
    await dirHandle.getFileHandle(fileName);
    return true;
  } catch {
    return false;
  }
}

async function readFileText(
  dirHandle: FileSystemDirectoryHandle,
  fileName: string,
): Promise<string | null> {
  try {
    const fileHandle = await dirHandle.getFileHandle(fileName);
    const file = await fileHandle.getFile();
    return await file.text();
  } catch {
    return null;
  }
}

async function listDirectoryNames(
  dirHandle: FileSystemDirectoryHandle,
): Promise<string[]> {
  const names: string[] = [];
  for await (const [name, handle] of (dirHandle as any).entries()) {
    if (handle.kind === 'directory' && !name.startsWith(BACKUP_FOLDER_PREFIX)) {
      names.push(name);
    }
  }
  return names.sort();
}

async function listFileNames(
  dirHandle: FileSystemDirectoryHandle,
): Promise<string[]> {
  const names: string[] = [];
  for await (const [name, handle] of (dirHandle as any).entries()) {
    if (handle.kind === 'file') {
      names.push(name);
    }
  }
  return names.sort();
}

// ─── Board Detection ───

/**
 * Examine a directory's file structure to determine which lightsaber board
 * it belongs to. Returns null if the board cannot be identified.
 */
export async function detectBoardFromDirectory(
  dirHandle: FileSystemDirectoryHandle,
): Promise<DetectedBoard | null> {
  const evidence: string[] = [];
  const files = await listFileNames(dirHandle);
  const dirs = await listDirectoryNames(dirHandle);

  // --- ProffieOS detection ---
  const hasConfigH = files.includes('config.h');
  const hasPresetsDir = dirs.includes('presets');
  const hasFontDirs = dirs.some((d) => /^font\d+$/.test(d) || /^[A-Z]/.test(d));

  if (hasConfigH) {
    evidence.push('Found config.h');
    const configContent = await readFileText(dirHandle, 'config.h');
    if (configContent) {
      const isProffie =
        configContent.includes('CONFIG_TOP') ||
        configContent.includes('proffieboard') ||
        configContent.includes('NUM_BLADES') ||
        configContent.includes('ENABLE_WS2811');
      if (isProffie) {
        evidence.push('config.h contains ProffieOS markers');
        return { boardId: 'proffie', confidence: 'high', evidence };
      }
    }
    // config.h exists but no ProffieOS markers — still likely Proffie
    if (hasFontDirs || hasPresetsDir) {
      evidence.push('Has font directories alongside config.h');
      return { boardId: 'proffie', confidence: 'medium', evidence };
    }
    return { boardId: 'proffie', confidence: 'low', evidence };
  }

  if (hasPresetsDir) {
    evidence.push('Found presets/ directory (ProffieOS layout)');
    return { boardId: 'proffie', confidence: 'medium', evidence };
  }

  // --- CFX detection ---
  const hasConfigTxt = files.includes('config.txt');
  if (hasConfigTxt) {
    evidence.push('Found config.txt');
    const content = await readFileText(dirHandle, 'config.txt');
    if (content) {
      const isCfx =
        content.includes('[general]') ||
        content.includes('profiles=') ||
        content.includes('[profile') ||
        content.toLowerCase().includes('cfx');
      if (isCfx) {
        evidence.push('config.txt contains CFX markers');
        return { boardId: 'cfx', confidence: 'high', evidence };
      }
    }
    // config.txt without clear markers
    evidence.push('config.txt present but no clear CFX markers');
    return { boardId: 'cfx', confidence: 'low', evidence };
  }

  // --- Golden Harvest detection ---
  const hasConfigIni = files.includes('config.ini');
  if (hasConfigIni) {
    evidence.push('Found config.ini');
    const content = await readFileText(dirHandle, 'config.ini');
    if (content) {
      const isGH =
        content.includes('[board]') ||
        content.includes('Golden Harvest') ||
        content.includes('color_base=') ||
        content.toLowerCase().includes('golden');
      if (isGH) {
        evidence.push('config.ini contains Golden Harvest markers');
        return { boardId: 'golden_harvest', confidence: 'high', evidence };
      }
    }
    evidence.push('config.ini present but no clear GH markers');
    return { boardId: 'golden_harvest', confidence: 'low', evidence };
  }

  // --- Xenopixel detection ---
  if (dirs.includes('set')) {
    const setDir = await dirHandle.getDirectoryHandle('set');
    if (await fileExists(setDir, 'config.ini')) {
      evidence.push('Found set/config.ini (Xenopixel V3 layout)');
      return { boardId: 'xenopixel', confidence: 'high', evidence };
    }
  }
  const hasConfigJson = files.includes('config.json');
  if (hasConfigJson) {
    evidence.push('Found config.json');
    const content = await readFileText(dirHandle, 'config.json');
    if (content) {
      try {
        const parsed = JSON.parse(content);
        // Validate parsed JSON is a plain object before accessing properties
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          evidence.push('config.json is not a valid object');
        } else {
          const isXeno =
            'profiles' in parsed ||
            'generator' in parsed ||
            'version' in parsed;
          if (isXeno) {
            evidence.push('config.json contains Xenopixel-style structure');
            return { boardId: 'xenopixel', confidence: 'high', evidence };
          }
        }
      } catch {
        // Invalid JSON
      }
    }
    evidence.push('config.json present but structure unclear');
    return { boardId: 'xenopixel', confidence: 'low', evidence };
  }

  return null;
}

// ─── Runtime preset support detection ───

export interface RuntimePresetSupport {
  /** True if `presets.ini` exists at the SD card root. */
  hasPresetsIni: boolean;
  /**
   * The first non-empty line of `presets.ini`, if present. Used by
   * CardWriter to display "your firmware's install_time is X" feedback
   * and to source the install_time substitution at write time. Null
   * means the file is missing or its first line isn't a valid
   * `installed=` line.
   */
  installedLine: string | null;
}

/**
 * Probe whether the directory looks like an SD card for a saber that
 * uses ProffieOS runtime presets (any board compiled with
 * `SAVE_PRESET`). Kept separate from `detectBoardFromDirectory` because
 * the SD card of a ProffieOS saber typically has BOTH config.h
 * (compiled-in) AND presets.ini (runtime-loaded) — conflating them
 * would obscure the runtime path's availability.
 */
export async function detectRuntimePresetSupport(
  dirHandle: FileSystemDirectoryHandle,
): Promise<RuntimePresetSupport> {
  const content = await readFileText(dirHandle, 'presets.ini');
  if (content === null) {
    return { hasPresetsIni: false, installedLine: null };
  }

  // Find the first non-empty, non-comment line.
  const lines = content.split(/\r?\n/);
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (trimmed.length === 0) continue;
    if (trimmed.startsWith('#')) continue;
    if (trimmed.startsWith('installed=')) {
      return { hasPresetsIni: true, installedLine: trimmed };
    }
    // File exists but doesn't start with installed= → not a valid
    // presets.ini per ProffieOS's ValidatePresets().
    return { hasPresetsIni: true, installedLine: null };
  }
  return { hasPresetsIni: true, installedLine: null };
}

// ─── Preset Listing ───

/**
 * List existing presets/fonts already on the SD card.
 */
export async function listExistingPresets(
  dirHandle: FileSystemDirectoryHandle,
  boardId: BoardId,
): Promise<ExistingPreset[]> {
  const presets: ExistingPreset[] = [];
  const dirs = await listDirectoryNames(dirHandle);

  switch (boardId) {
    case 'proffie': {
      // ProffieOS: parse config.h for font names, or list font directories
      const configContent = await readFileText(dirHandle, 'config.h');
      if (configContent) {
        // Extract preset names from Preset presets[] entries
        const presetRegex = /\{\s*"([^"]+)"\s*,\s*"[^"]*"\s*,/g;
        let match: RegExpExecArray | null;
        while ((match = presetRegex.exec(configContent)) !== null) {
          const { font } = splitNameFolder(match[1]);
          presets.push({ name: font, fontFolder: font });
        }
      }
      if (presets.length === 0) {
        // Fallback: list directories that look like font folders
        for (const dir of dirs) {
          if (dir !== 'common' && dir !== 'presets' && !dir.startsWith('.') && !isNameFolder(dir)) {
            presets.push({ name: dir, fontFolder: dir });
          }
        }
      }
      break;
    }

    case 'cfx': {
      // CFX: font folders with per-folder config.txt
      for (const dir of dirs) {
        if (/^font\d+$/i.test(dir) || !dir.startsWith('.')) {
          try {
            const fontDir = await dirHandle.getDirectoryHandle(dir);
            const hasFontConfig = await fileExists(fontDir, 'config.txt');
            if (hasFontConfig) {
              const fontConfig = await readFileText(fontDir, 'config.txt');
              const nameMatch = fontConfig?.match(/name=(.+)/);
              presets.push({
                name: nameMatch ? nameMatch[1].trim() : dir,
                fontFolder: dir,
              });
            } else {
              presets.push({ name: dir, fontFolder: dir });
            }
          } catch {
            presets.push({ name: dir, fontFolder: dir });
          }
        }
      }
      break;
    }

    case 'golden_harvest': {
      // GH: parse config.ini for profile sections
      const content = await readFileText(dirHandle, 'config.ini');
      if (content) {
        const profileRegex = /\[profile(\d+)\]\s*\n(?:.*\n)*?name=(.+)/g;
        let match: RegExpExecArray | null;
        while ((match = profileRegex.exec(content)) !== null) {
          presets.push({
            name: match[2].trim(),
            fontFolder: `font${match[1]}`,
          });
        }
      }
      if (presets.length === 0) {
        for (const dir of dirs) {
          if (/^font\d+$/i.test(dir)) {
            presets.push({ name: dir, fontFolder: dir });
          }
        }
      }
      break;
    }

    case 'xenopixel': {
      // Xenopixel: parse config.json
      const content = await readFileText(dirHandle, 'config.json');
      if (content) {
        try {
          const parsed = JSON.parse(content);
          if (Array.isArray(parsed.profiles)) {
            for (const profile of parsed.profiles) {
              presets.push({
                name: profile.name ?? `Profile ${profile.id}`,
                fontFolder: profile.font ?? `font${profile.id}`,
              });
            }
          }
        } catch {
          // Invalid JSON
        }
      }
      if (presets.length === 0) {
        for (const dir of dirs) {
          if (/^(font)?\d+$/i.test(dir)) {
            presets.push({ name: dir, fontFolder: dir });
          }
        }
      }
      break;
    }
  }

  return presets;
}

// ─── Backup ───

/** Every "Write to Card" backup lands in one folder with this prefix. */
export const BACKUP_FOLDER_PREFIX = 'kyberstation_backup_';

/**
 * Read a file's bytes, or null when it doesn't exist. Any other failure
 * throws: treating an unreadable file as missing would let a write replace
 * it without a backup.
 */
export async function readFileBytesIfExists(
  dirHandle: FileSystemDirectoryHandle,
  path: string,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const parts = path.split('/');
  const fileName = parts.pop()!;
  let fileHandle: FileSystemFileHandle;
  try {
    let dir = dirHandle;
    for (const part of parts) dir = await dir.getDirectoryHandle(part);
    fileHandle = await dir.getFileHandle(fileName);
  } catch (err) {
    if ((err as { name?: unknown } | null)?.name === 'NotFoundError') return null;
    throw err;
  }
  return new Uint8Array(await (await fileHandle.getFile()).arrayBuffer());
}

/** Every file in a folder on the card and in the folders inside it, as paths from there. */
export async function listFolderOnCard(dirHandle: FileSystemDirectoryHandle, folder: string): Promise<string[]> {
  const files: string[] = [];
  const walk = async (dir: FileSystemDirectoryHandle, path: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for await (const [name, entry] of (dir as any).entries()) {
      if (name.startsWith('.')) continue;
      if (entry.kind === 'directory') await walk(entry, `${path}${name}/`);
      else files.push(`${path}${name}`);
    }
  };
  await walk(await dirHandle.getDirectoryHandle(folder), '');
  return files.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, i) => byte === b[i]);
}

export interface FileAboutToBeWritten {
  path: string;
  content: Uint8Array;
}

/**
 * Copy every existing file that `incoming` would change into a new backup
 * folder, keeping the paths, and read each copy back to be sure. Throws if
 * anything can't be backed up; the caller must then not write.
 *
 * Returns the folder name and the paths saved, or null when nothing on the
 * card would change.
 */
export async function backupFilesBeforeWrite(
  dirHandle: FileSystemDirectoryHandle,
  incoming: FileAboutToBeWritten[],
  stamp: string,
): Promise<{ folder: string; paths: string[] } | null> {
  const originals: FileAboutToBeWritten[] = [];
  for (const { path, content } of incoming) {
    const existing = await readFileBytesIfExists(dirHandle, path);
    if (existing && !bytesEqual(existing, content)) originals.push({ path, content: existing });
  }
  if (originals.length === 0) return null;

  // Never reuse a folder: it would overwrite an earlier backup.
  const taken = new Set<string>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  for await (const [name] of (dirHandle as any).entries()) taken.add(name);
  let folder = `${BACKUP_FOLDER_PREFIX}${stamp}`;
  for (let n = 2; taken.has(folder); n++) folder = `${BACKUP_FOLDER_PREFIX}${stamp}_${n}`;

  const root = await ensureDirectory(dirHandle, folder);
  for (const { path, content } of originals) {
    const parts = path.split('/');
    const fileName = parts.pop()!;
    let dir = root;
    for (const part of parts) dir = await ensureDirectory(dir, part);
    await writeFileToDirectory(dir, fileName, content as Uint8Array<ArrayBuffer>);
    const copy = await readFileBytesIfExists(root, path);
    if (!copy || !bytesEqual(copy, content)) throw new Error(`backup of ${path} did not verify`);
  }
  return { folder, paths: originals.map((o) => o.path) };
}

// ─── Write Utilities ───

/**
 * Write a string or bytes to a file within a directory, creating or overwriting.
 */
export async function writeFileToDirectory(
  dirHandle: FileSystemDirectoryHandle,
  fileName: string,
  content: string | Uint8Array<ArrayBuffer>,
): Promise<void> {
  const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  await writable.write(content);
  await writable.close();
}

/**
 * Create a subdirectory if it does not exist.
 */
export async function ensureDirectory(
  dirHandle: FileSystemDirectoryHandle,
  dirName: string,
): Promise<FileSystemDirectoryHandle> {
  return dirHandle.getDirectoryHandle(dirName, { create: true });
}

/**
 * Verify a file's contents match the expected string.
 */
export async function verifyFileContents(
  dirHandle: FileSystemDirectoryHandle,
  fileName: string,
  expected: string | Uint8Array,
): Promise<boolean> {
  if (typeof expected !== 'string') {
    const written = await readFileBytesIfExists(dirHandle, fileName);
    return written !== null && bytesEqual(written, expected);
  }
  const folders = fileName.split('/');
  const name = folders.pop()!;
  let dir = dirHandle;
  try {
    for (const folder of folders) dir = await dir.getDirectoryHandle(folder);
  } catch {
    return false;
  }
  return (await readFileText(dir, name)) === expected;
}
