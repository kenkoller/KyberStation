// From a config.h to the software for the saber, with the compiler that runs in
// the browser. Runs in the background (worker.ts), in the tests, and in
// scripts/browser-builder, so it only uses types that disappear.

import type { Files, Finished } from './wasi';

/** What a board needs besides its files. Made by scripts/browser-builder/make-pack.mjs. */
export interface Recipe {
  /** For clang: everything but how hard to try and the name of the result. */
  clang: readonly string[];
  /** For the linker, which finds `design.o` and writes `out.elf`. */
  link: readonly string[];
  /** Where the config.h goes. */
  config: string;
  /** Room on the board, start-up block included. */
  roomBytes: number;
  /** The first 1,024 bytes of every ProffieOS for this board, as SHA-256. */
  startBlock: string;
  /**
   * The routines the chip calls, by their place in its table. `filled` places are
   * the same for every design; at the `needed` ones there is more than a full stop.
   */
  routines: { filled: readonly number[]; needed: readonly number[] };
}

export interface Kit {
  compiler: WebAssembly.Module;
  /** ProffieOS and the headers it needs. */
  sources: Files;
  /** What is the same for every design. */
  parts: Files;
  recipe: Recipe;
  run: (module: WebAssembly.Module, args: readonly string[], files: Files) => Finished;
}

/** The unpacked files, where the compiler and the linker look for them. */
export function sortPack(headers: Files, pack: Files): Pick<Kit, 'sources' | 'parts'> {
  const sources: Files = {};
  const parts: Files = {};
  for (const [name, bytes] of Object.entries(headers)) sources[name.startsWith('usr/') ? name : `usr/${name}`] = bytes;
  for (const [name, bytes] of Object.entries(pack)) {
    if (name.startsWith('sources/')) sources[name.slice(8)] = bytes;
    else if (name.startsWith('parts/')) parts[name.slice(6)] = bytes;
  }
  return { sources, parts };
}

export type MakeTrouble = 'compile' | 'too-big' | 'no-memory' | 'broken';

export class MakeProblem extends Error {
  readonly trouble: MakeTrouble;
  readonly lines: readonly string[];
  constructor(trouble: MakeTrouble, lines: readonly string[] = []) {
    super(trouble);
    this.trouble = trouble;
    this.lines = lines;
  }
}

/** Built for speed, in between, and as small as possible. The saber feels the difference: see docs/OWN_COMPILER_PLAN.md. */
const SETTINGS = ['-O2', '-Os', '-Oz'] as const;
export type Setting = (typeof SETTINGS)[number];
/** Size of a build next to the same one for speed. Measured with four decks; a little less, so nothing that fits is skipped. */
const SMALLER: Record<Setting, number> = { '-O2': 1, '-Os': 0.84, '-Oz': 0.74 };

const START_BLOCK_BYTES = 1024;
const ROUTINES = 100;

/** The compiler's errors, without the folders they are in. */
export function errorLines(log: string): string[] {
  const lines = log
    .split('\n')
    .filter((line) => /\berror:/.test(line))
    .map((line) => line.replace(/(?:[\w.-]*\/)+/g, '').slice(0, 300));
  return [...new Set(lines)].slice(0, 8);
}

/** How many bytes too many for the chip, or null when something else is wrong. */
function tooManyBytes(log: string): number | null {
  const over = [...log.matchAll(/will not fit in region '(\w+)': overflowed by (\d+) bytes/g)];
  const other = log.split('\n').some((line) => line.includes('error:') && !line.includes('will not fit in region'));
  if (over.length === 0 || other) return null;
  // The working memory is full: smaller code doesn't help.
  if (over.some(([, region]) => region !== 'FLASH')) throw new MakeProblem('too-big');
  return Math.max(...over.map((m) => Number(m[2])));
}

/** The bytes for the chip: every part of the joined file that is kept in flash, at its place. */
export function flashImage(elf: Uint8Array, start = 0x0800_0000): Uint8Array {
  const d = new DataView(elf.buffer, elf.byteOffset, elf.byteLength);
  const table = d.getUint32(28, true);
  const size = d.getUint16(42, true);
  const parts: Array<[number, Uint8Array]> = [];
  for (let i = 0; i < d.getUint16(44, true); i++) {
    const at = table + i * size;
    const from = d.getUint32(at + 4, true);
    const length = d.getUint32(at + 16, true);
    if (d.getUint32(at, true) === 1 && length > 0) parts.push([d.getUint32(at + 12, true) - start, elf.subarray(from, from + length)]);
  }
  const end = Math.max(0, ...parts.map(([to, bytes]) => to + bytes.length));
  // A part at address 0 or in the working memory would make this enormous.
  if (end > 16 * 1024 * 1024 || parts.some(([to]) => to < 0)) throw new MakeProblem('broken', ['A part of it landed outside the chip.']);
  const image = new Uint8Array(end);
  for (const [to, bytes] of parts) image.set(bytes, to);
  return image;
}

export async function sha256(bytes: Uint8Array): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>));
  return Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * What is wrong with it, or null. These are the faults that kept the first
 * software made this way from starting, although it had linked and had a normal
 * size. The memory map in the pack checks the rest while linking.
 */
export async function whatIsWrong(image: Uint8Array, recipe: Recipe): Promise<string | null> {
  if (image.length > recipe.roomBytes) return 'It is bigger than the chip.';
  if (image.length < START_BLOCK_BYTES + ROUTINES * 4 + 4) return 'It is far too small.';
  if ((await sha256(image.slice(0, START_BLOCK_BYTES))) !== recipe.startBlock) return 'Its start-up block is not the usual one.';

  const d = new DataView(image.buffer, image.byteOffset, image.byteLength);
  const routine = (n: number) => d.getUint32(START_BLOCK_BYTES + n * 4, true);
  const inside = (at: number) => at % 2 === 1 && at > 0x0800_0000 + START_BLOCK_BYTES && at < 0x0800_0000 + image.length;
  const filled = Array.from({ length: ROUTINES }, (_, i) => i + 1).filter((n) => routine(n) !== 0);
  if (filled.join() !== recipe.routines.filled.join()) return 'Its table of routines has other places filled than usual.';
  if (!filled.every((n) => inside(routine(n)))) return 'Its table of routines points outside the software.';
  // Whatever isn't used stops the chip, all with the same few bytes.
  const times = new Map<number, number>();
  for (const n of filled) times.set(routine(n), (times.get(routine(n)) ?? 0) + 1);
  const [stop] = [...times].sort((a, b) => b[1] - a[1])[0]!;
  if (recipe.routines.needed.some((n) => routine(n) === stop)) return 'Routines it needs are missing from its table.';
  return null;
}

/** A compiler that runs out of memory stops in the middle, in one of several ways. */
function whyItStopped(err: unknown): MakeProblem {
  if (err instanceof MakeProblem) return err;
  const said = `${err instanceof Error ? err.message : err} ${(err as { log?: string }).log ?? ''}`;
  const memory = err instanceof RangeError || /out of memory|allocation failed|could not allocate|bad_alloc/i.test(said);
  return new MakeProblem(memory ? 'no-memory' : 'broken', [said.trim().slice(0, 300)]);
}

export interface Made {
  software: Uint8Array;
  setting: Setting;
  /** The most memory one step took, in bytes. */
  memory: number;
}

/** Builds for speed, and smaller only when it wouldn't fit. */
export async function makeSoftware(kit: Kit, configH: string, onSetting: (setting: Setting) => void = () => {}): Promise<Made> {
  const { compiler, recipe, run } = kit;
  const sources = { ...kit.sources, [recipe.config]: new TextEncoder().encode(configH) };
  let memory = 0;
  const go = (args: readonly string[], files: Files) => {
    try {
      const done = run(compiler, args, files);
      memory = Math.max(memory, done.memory);
      if (done.code !== 0 && /out of memory/i.test(done.log)) throw new MakeProblem('no-memory');
      return done;
    } catch (err) {
      throw whyItStopped(err);
    }
  };

  let sizeForSpeed = 0;
  for (const setting of SETTINGS) {
    if (sizeForSpeed * SMALLER[setting] > recipe.roomBytes) continue;
    onSetting(setting);
    const design = go(['clang', ...recipe.clang.map((a) => (a === '-O?' ? setting : a)), '-o', 'design.o'], sources);
    if (design.code !== 0 || !design.files['design.o']) throw new MakeProblem('compile', errorLines(design.log));
    const joined = go(['ld.lld', ...recipe.link], { ...kit.parts, 'design.o': design.files['design.o'] });
    if (joined.code !== 0 || !joined.files['out.elf']) {
      const over = tooManyBytes(joined.log);
      if (over === null) throw new MakeProblem('broken', errorLines(joined.log));
      if (sizeForSpeed === 0) sizeForSpeed = recipe.roomBytes + over;
      continue;
    }
    const software = flashImage(joined.files['out.elf']);
    // The memory map has the whole chip, but ProffieOS keeps its settings at the end.
    if (software.length > recipe.roomBytes) {
      if (sizeForSpeed === 0) sizeForSpeed = software.length;
      continue;
    }
    const wrong = await whatIsWrong(software, recipe);
    if (wrong) throw new MakeProblem('broken', [wrong]);
    return { software, setting, memory };
  }
  throw new MakeProblem('too-big');
}
