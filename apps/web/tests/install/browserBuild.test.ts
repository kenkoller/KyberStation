// @vitest-environment jsdom
// Making software in the browser, without the real compiler: what it is told,
// what is refused, and what gets kept. The real one is tried by
// scripts/browser-builder/build.mjs.
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorLines, flashImage, makeSoftware, sortPack, whatIsWrong, type Kit, type Recipe } from '@/lib/install/browser/make';
import { getBuilt, getFiles, getList, keepBuilt } from '@/lib/install/browser/pack';
import { run, untar } from '@/lib/install/browser/wasi';

const FLASH = 0x08000000;
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const START = new Uint8Array(1024).fill(7);
/** Routines 1 to 5, of which the chip needs 1 and 3. */
const recipe: Recipe = {
  clang: ['-c', '-O?', 'ProffieOS.ino.cpp'],
  link: ['-T', 'memory.ld', '-o', 'out.elf', 'design.o'],
  config: 'ProffieOS/config/kyberstation.h',
  roomBytes: 20_000,
  startBlock: sha(START),
  routines: { filled: [1, 2, 3, 4, 5], needed: [1, 3] },
};

function image(bytes: number, routines: Record<number, number> = {}): Uint8Array {
  const all = new Uint8Array(bytes).fill(0xaa);
  all.set(START);
  const d = new DataView(all.buffer);
  const table = { 1: 0x801, 2: 0x901, 3: 0xa01, 4: 0x901, 5: 0x901, ...routines } as Record<number, number>;
  for (let n = 1; n <= 100; n++) d.setUint32(1024 + n * 4, table[n] ? FLASH + table[n]! : 0, true);
  return all;
}

/** A joined file with these parts of the chip in it. */
function elf(parts: Array<[address: number, bytes: Uint8Array]>): Uint8Array {
  const start = 52 + parts.length * 32;
  const out = new Uint8Array(start + parts.reduce((n, [, b]) => n + b.length, 0));
  const d = new DataView(out.buffer);
  d.setUint32(28, 52, true);
  d.setUint16(42, 32, true);
  d.setUint16(44, parts.length, true);
  let from = start;
  parts.forEach(([address, bytes], i) => {
    const at = 52 + i * 32;
    d.setUint32(at, 1, true);
    d.setUint32(at + 4, from, true);
    d.setUint32(at + 12, address, true);
    d.setUint32(at + 16, bytes.length, true);
    out.set(bytes, from);
    from += bytes.length;
  });
  return out;
}

const OVER = (bytes: number, region = 'FLASH') =>
  `ld.lld: error: section '.text' will not fit in region '${region}': overflowed by ${bytes} bytes\n`;

/** A compiler whose software has these sizes, or whose linker says something else. */
function compiler(result: (setting: string) => Uint8Array | string, compile: (files: Record<string, Uint8Array>) => string = () => '') {
  const settings: string[] = [];
  const kit: Kit = {
    compiler: {} as WebAssembly.Module,
    recipe,
    sources: { 'ProffieOS/ProffieOS.h': new Uint8Array(1) },
    parts: { 'memory.ld': new Uint8Array(1) },
    run: (_, args, files) => {
      const done = { code: 0, log: '', files: {} as Record<string, Uint8Array>, memory: 1000 };
      if (args[0] === 'clang') {
        settings.push(args.find((a) => /^-O.$/.test(a))!);
        const log = compile(files);
        return log ? { ...done, code: 1, log } : { ...done, files: { 'design.o': new Uint8Array(1) } };
      }
      expect(Object.keys(files)).toContain('design.o');
      const made = result(settings.at(-1)!);
      return typeof made === 'string' ? { ...done, code: 1, log: made } : { ...done, files: { 'out.elf': elf([[FLASH, made]]) } };
    },
  };
  return { kit, settings };
}

describe('building', () => {
  it('builds for speed when that fits, from the file it was given', async () => {
    let asked = '';
    const { kit, settings } = compiler(() => image(8000), (files) => {
      asked = new TextDecoder().decode(files[recipe.config]);
      return '';
    });
    const made = await makeSoftware(kit, '#define NUM_BLADES 1');
    expect(made).toMatchObject({ setting: '-O2', memory: 1000 });
    expect(made.software).toEqual(image(8000));
    expect(asked).toBe('#define NUM_BLADES 1');
    expect(settings).toEqual(['-O2']);
  });

  it('makes it smaller only when it has to', async () => {
    const little = compiler((s) => (s === '-O2' ? OVER(1000) : image(19_000)));
    expect((await makeSoftware(little.kit, '')).setting).toBe('-Os');
    expect(little.settings).toEqual(['-O2', '-Os']);

    // Far too big: the middle setting would only cost time.
    const much = compiler((s) => (s === '-O2' ? OVER(5500) : image(19_000)));
    expect((await makeSoftware(much.kit, '')).setting).toBe('-Oz');
    expect(much.settings).toEqual(['-O2', '-Oz']);

    // It fits on the chip, but not in the part that ProffieOS leaves free.
    const last = compiler((s) => image(s === '-O2' ? 20_004 : 19_000));
    expect((await makeSoftware(last.kit, '')).setting).toBe('-Os');
  });

  it('says so when nothing makes it fit', async () => {
    const never = compiler(() => OVER(1000));
    await expect(makeSoftware(never.kit, '')).rejects.toMatchObject({ trouble: 'too-big' });
    expect(never.settings).toEqual(['-O2', '-Os', '-Oz']);
    // Smaller code leaves the working memory as full as it was.
    const memory = compiler(() => OVER(64, 'SRAM1'));
    await expect(makeSoftware(memory.kit, '')).rejects.toMatchObject({ trouble: 'too-big' });
    expect(memory.settings).toEqual(['-O2']);
  });

  it('tells a mistake in the design from a mistake of ours', async () => {
    const log = "In file included from ProffieOS.ino.cpp:12:\nProffieOS/config/kyberstation.h:60:14: error: no template named 'Layerz'\nProffieOS/config/kyberstation.h:60:14: error: no template named 'Layerz'\n";
    await expect(makeSoftware(compiler(() => '', () => log).kit, '')).rejects.toMatchObject({
      trouble: 'compile',
      lines: ["kyberstation.h:60:14: error: no template named 'Layerz'"],
    });
    await expect(makeSoftware(compiler(() => 'ld.lld: error: undefined symbol: main\n').kit, '')).rejects.toMatchObject({ trouble: 'broken' });
  });

  it('knows when the memory ran out', async () => {
    const full = compiler(() => image(8000), () => 'LLVM ERROR: out of memory\nAllocation failed');
    await expect(makeSoftware(full.kit, '')).rejects.toMatchObject({ trouble: 'no-memory' });
    const { kit } = compiler(() => image(8000));
    const stops = (err: Error) => ({ ...kit, run: () => { throw err; } });
    await expect(makeSoftware(stops(new RangeError('WebAssembly.Memory(): could not allocate memory')), '')).rejects.toMatchObject({ trouble: 'no-memory' });
    await expect(makeSoftware(stops(new Error('unreachable')), '')).rejects.toMatchObject({ trouble: 'broken', lines: ['unreachable'] });
  });

  it('never hands over software that would not start', async () => {
    for (const [made, why] of [
      [image(8000).fill(1, 0, 4), /start-up block/],
      [image(8000, { 5: 0 }), /other places/],
      [image(8000, { 6: 0x801 }), /other places/],
      [image(8000, { 2: 9001 }), /outside/],
      // The first ones made this way: a full table, but nothing in it that the chip needs.
      [image(8000, { 1: 0x901, 3: 0x901 }), /missing/],
      [image(8000).subarray(0, 1200), /too small/],
    ] as const) {
      expect(await whatIsWrong(made, recipe)).toMatch(why);
      await expect(makeSoftware(compiler(() => new Uint8Array(made)).kit, '')).rejects.toMatchObject({ trouble: 'broken' });
    }
    expect(await whatIsWrong(image(8000), recipe)).toBeNull();
  });

  it('puts every part at its place on the chip, and nothing outside it', () => {
    const two = flashImage(elf([[FLASH, new Uint8Array([1, 2])], [FLASH + 6, new Uint8Array([3])]]));
    expect([...two]).toEqual([1, 2, 0, 0, 0, 0, 3]);
    for (const address of [0, 0x20000000]) expect(() => flashImage(elf([[address, new Uint8Array(4)]]))).toThrow('broken');
  });

  it('sorts what the compiler needs from what the linker needs', () => {
    const one = new Uint8Array(1);
    expect(sortPack({ 'include/a.h': one, 'usr/b.h': one }, { 'sources/ProffieOS.ino.cpp': one, 'parts/crt0.o': one })).toEqual({
      sources: { 'usr/include/a.h': one, 'usr/b.h': one, 'ProffieOS.ino.cpp': one },
      parts: { 'crt0.o': one },
    });
    expect(errorLines('warning: x\n')).toEqual([]);
  });
});

// ─── The files ───

/** The browser's storage, in memory. */
function storage() {
  const kept = new Map<string, Uint8Array>();
  const store = {
    match: async (url: string) => (kept.has(url) ? new Response(kept.get(url) as BodyInit) : undefined),
    put: async (url: string, answer: Response) => void kept.set(url, new Uint8Array(await answer.arrayBuffer())),
    keys: async () => [...kept.keys()].map((url) => ({ url })),
    delete: async (r: { url: string }) => kept.delete(r.url),
  };
  vi.stubGlobal('caches', { open: async () => store });
  return kept;
}
const FOLDER = 'http://localhost:3000/compiler/';
const bytes = (text: string) => new TextEncoder().encode(text);
const words = (b: Uint8Array | null) => b && new TextDecoder().decode(b);
const file = (name: string, content: Uint8Array) => ({ file: name, bytes: content.length, sha256: sha(content) });

describe('the files it needs', () => {
  let site: Record<string, Uint8Array>;
  let asked: string[];
  beforeEach(() => {
    site = { 'llvm.wasm': bytes('compiler'), 'v3.pack': bytes('board') };
    asked = [];
    vi.stubGlobal('fetch', async (url: string) => {
      const name = url.replace(FOLDER, '');
      asked.push(name);
      return name in site ? new Response(site[name] as BodyInit) : new Response('', { status: 404 });
    });
  });
  afterEach(() => void vi.unstubAllGlobals());

  it('gets them once, says how far it is, and checks them', async () => {
    const kept = storage();
    const wanted = [file('llvm.wasm', site['llvm.wasm']!), file('v3.pack', site['v3.pack']!)];
    const parts: number[] = [];
    expect((await getFiles(FOLDER, wanted, (p) => parts.push(p))).map((b) => new TextDecoder().decode(b))).toEqual(['compiler', 'board']);
    expect(parts[0]).toBe(0);
    expect(parts.at(-1)).toBe(1);
    expect(kept.size).toBe(2);

    asked = [];
    parts.length = 0;
    await getFiles(FOLDER, wanted, (p) => parts.push(p));
    expect([asked, parts]).toEqual([[], []]);

    // Damaged in the storage: it is fetched again.
    kept.set(`${FOLDER}v3.pack`, bytes('bored'));
    expect(new TextDecoder().decode((await getFiles(FOLDER, wanted, () => {}))[1])).toBe('board');
    expect(asked).toEqual(['v3.pack']);
  });

  it('takes nothing that is not what it should be', async () => {
    const kept = storage();
    const real = file('v3.pack', site['v3.pack']!);
    for (const wrong of ['bored', 'boa', 'board and more']) {
      site['v3.pack'] = bytes(wrong);
      await expect(getFiles(FOLDER, [real], () => {})).rejects.toThrow();
    }
    await expect(getFiles(FOLDER, [{ ...real, file: 'gone.pack' }], () => {})).rejects.toThrow('404');
    expect(kept.size).toBe(0);
  });

  it('works without a storage', async () => {
    vi.stubGlobal('caches', undefined);
    expect(await getFiles(FOLDER, [file('v3.pack', site['v3.pack']!)], () => {})).toHaveLength(1);
    expect(await getBuilt(FOLDER, 'a')).toBeNull();
    await keepBuilt(FOLDER, 'a', bytes('x'));
  });

  it('keeps the software that was built last, and only that', async () => {
    storage();
    await keepBuilt(FOLDER, 'first', bytes('1'));
    await keepBuilt(FOLDER, 'second', bytes('2'));
    expect(await getBuilt(FOLDER, 'first')).toBeNull();
    expect(words(await getBuilt(FOLDER, 'second'))).toBe('2');
  });

  it('knows a site without a compiler', async () => {
    expect(await getList(FOLDER)).toBeNull();
    site['compiler.json'] = bytes('{"version":2}');
    expect(await getList(FOLDER)).toBeNull();
    site['compiler.json'] = bytes('{"version":1,"boards":{}}');
    expect(await getList(FOLDER)).toEqual({ version: 1, boards: {} });
  });
});

// ─── The part of a system the compiler talks to ───

/** A small program: writes "hi" to a new file and "ok" to the screen, then stops with 3. */
function program(): Uint8Array {
  const text = (s: string) => [s.length, ...bytes(s)];
  const list = (...items: number[][]) => [items.length, ...items.flat()];
  const part = (id: number, body: number[]) => [id, body.length, ...body];
  const [I, L] = [0x7f, 0x7e];
  const num = (n: number) => [0x41, ...(n < 64 ? [n] : [(n & 0x7f) | 0x80, n >> 7])];
  const from = 'wasi_snapshot_preview1';
  const code = [
    // The file: fd 3 is the folder with everything; 1 makes a new one. Its number lands at 60.
    ...num(3), ...num(0), ...num(32), ...num(5), ...num(1), 0x42, 0, 0x42, 0, ...num(0), ...num(60), 0x10, 1, 0x1a,
    ...num(60), 0x28, 2, 0, ...num(0), ...num(1), ...num(56), 0x10, 0, 0x1a,
    ...num(1), ...num(8), ...num(1), ...num(56), 0x10, 0, 0x1a,
    ...num(3), 0x10, 2, 0x0b,
  ];
  return new Uint8Array([
    0, 0x61, 0x73, 0x6d, 1, 0, 0, 0,
    ...part(1, list([0x60, 4, I, I, I, I, 1, I], [0x60, 9, I, I, I, I, I, L, L, I, I, 1, I], [0x60, 1, I, 0], [0x60, 0, 0])),
    ...part(2, list([...text(from), ...text('fd_write'), 0, 0], [...text(from), ...text('path_open'), 0, 1], [...text(from), ...text('proc_exit'), 0, 2])),
    ...part(3, [1, 3]),
    ...part(5, [1, 0, 1]),
    ...part(7, list([...text('memory'), 2, 0], [...text('_start'), 0, 3])),
    ...part(10, [1, code.length + 1, 0, ...code]),
    ...part(11, list([0, ...num(0), 0x0b, 16, 16, 0, 0, 0, 2, 0, 0, 0, 18, 0, 0, 0, 2, 0, 0, 0], [0, ...num(16), 0x0b, ...text('hiok')], [0, ...num(32), 0x0b, ...text('a.txt')])),
  ]);
}

describe('the shell around it', () => {
  it('runs a program with files in memory', async () => {
    const module = await WebAssembly.compile(program() as Uint8Array<ArrayBuffer>);
    const done = run(module, ['test'], { 'in/old.h': bytes('old') });
    expect(done).toMatchObject({ code: 3, log: 'ok', memory: 65536 });
    // Only what is new.
    expect(Object.fromEntries(Object.entries(done.files).map(([n, b]) => [n, new TextDecoder().decode(b)]))).toEqual({ 'a.txt': 'hi' });
  });

  it('unpacks a tar', () => {
    const head = new Uint8Array(512);
    head.set(bytes('b.h'), 0);
    head.set(bytes('00000000002\0'), 124);
    head.set(bytes('0'), 156);
    head.set(bytes('ustar\0'), 257);
    head.set(bytes('long/folder'), 345);
    const tar = new Uint8Array(512 * 4);
    tar.set(head);
    tar.set(bytes('hi'), 512);
    const files = untar(tar);
    expect(Object.keys(files)).toEqual(['long/folder/b.h']);
    expect(words(files['long/folder/b.h']!)).toBe('hi');
  });
});
