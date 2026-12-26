// Makes what the browser needs to build software for a saber, in
// apps/web/public/compiler (not in git, 90 MB):
//
//   compiler.json          what there is, its sizes and checksums, and how to use it
//   llvm-<sum>.wasm        clang and its linker, from github.com/kenkoller/kyberstation-compiler
//   headers-<sum>.pack     the compiler's own headers, those that a saber needs
//   v3-<sum>.pack          ProffieOS 7.12 and everything that is the same for every design
//
//   COMPILER=<folder with llvm.wasm and headers.tar> node scripts/browser-builder/make-pack.mjs
//
//   PROFFIEOS_SRC   repo to take ProffieOS from, URL or local path
//   WORK_DIR        scratch folder    (default: a new temp dir; the same one again is quicker)
//   OUT             where it goes     (default: apps/web/public/compiler)
//
// Needs arduino-cli with the proffieboard:stm32l4 core 4.6. The parts are made
// with its compiler and its flags, without LTO, which the browser's linker
// can't read. What had to change in the sources is in patches/.
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';
import { headersFrom } from './headers.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const run = promisify(execFile);
const big = { maxBuffer: 256 * 1024 * 1024 };

const REF = 'v7.12';
const CORE_VERSION = '4.6';
const COMPILER = process.env.COMPILER;
const OUT = resolve(process.env.OUT ?? join(root, 'apps/web/public/compiler'));
const WORK = resolve(process.env.WORK_DIR ?? mkdtempSync(join(tmpdir(), 'pack-')));
const PROFFIEOS = process.env.PROFFIEOS_SRC ?? 'https://github.com/profezzorn/ProffieOS.git';
if (!COMPILER || !existsSync(join(COMPILER, 'llvm.wasm'))) {
  console.error('Say where the compiler is: COMPILER=<folder with llvm.wasm and headers.tar>');
  process.exit(1);
}

/** Only boards whose software from this pack has run on a saber. V2 is missing: nobody has tried it. */
const BOARDS = {
  v3: {
    fqbn: 'ProffieboardV3-L452RE:dosfs=sdmmc1,usb=cdc_msc',
    variant: 'STM32L452RE-ProffieboardV3',
    chip: 'STM32L452xx',
    startup: 'startup_stm32l452xx.S',
    // Every Proffieboard has the start-up code that was made for this chip.
    bootChip: 'STM32L433xx',
    memoryMap: 'linker_scripts/STM32L452RE_FLASH.ld',

    // The last 16 KB are ProffieOS's own room for settings.
    roomBytes: 507_904,
    references: ['v3-standard.h', 'v3-oled.h'],
  },
};

const data = JSON.parse(execFileSync('arduino-cli', ['config', 'dump', '--format', 'json'], { encoding: 'utf8' }));
const dataDir = (data.config ?? data).directories?.data ?? join(homedir(), 'Library/Arduino15');
const core = join(dataDir, 'packages/proffieboard/hardware/stm32l4', CORE_VERSION);
const gccDir = join(dataDir, 'packages/proffieboard/tools/arm-none-eabi-gcc');
/** The only folder in there. */
const inside = (folder) => join(folder, readdirSync(folder, { withFileTypes: true }).find((e) => e.isDirectory()).name);
const gcc = inside(gccDir);
const tool = (name) => join(gcc, 'bin', `arm-none-eabi-${name}`);
const FLOAT = 'thumb/v7e-m+fp/hard';

/** Runs jobs a few at a time and stops at the first that fails. */
async function all(jobs, atOnce = 6) {
  const left = [...jobs];
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      for (let job = left.shift(); job; job = left.shift()) await job();
    }),
  );
}

const sum = (bytes) => createHash('sha256').update(bytes).digest('hex');

/** A tar that is the same every time for the same files. */
function tar(files) {
  const blocks = [];
  for (const name of Object.keys(files).sort()) {
    const bytes = files[name];
    const head = Buffer.alloc(512);
    let [prefix, last] = ['', name];
    if (name.length > 100) {
      const cut = name.indexOf('/', name.length - 101);
      [prefix, last] = [name.slice(0, cut), name.slice(cut + 1)];
    }
    if (last.length > 100 || prefix.length > 155) throw new Error(`too long for a tar: ${name}`);
    head.write(last, 0);
    head.write('0000644\0' + '0000000\0' + '0000000\0', 100);
    head.write(bytes.length.toString(8).padStart(11, '0') + '\0' + '00000000000\0' + '        ' + '0', 124);
    head.write('ustar\0' + '00', 257);
    head.write(prefix, 345);
    head.write(head.reduce((a, b) => a + b, 0).toString(8).padStart(6, '0') + '\0 ', 148);
    blocks.push(head, bytes, Buffer.alloc((512 - (bytes.length % 512)) % 512));
  }
  return Buffer.concat([...blocks, Buffer.alloc(1024)]);
}

/** Files of a folder that pass the test, as they are called from `from`. */
function take(files, folder, from, test) {
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    if (test(relative(folder, path))) files[from(relative(folder, path))] = readFileSync(path);
  }
}

/** The bytes at the start of the chip, from what arduino-cli made. */
function table(dfu) {
  const word = (n) => dfu.readUInt32LE(1024 + n * 4);
  const places = Array.from({ length: 100 }, (_, i) => i + 1).filter((n) => word(n) !== 0);
  const count = new Map();
  for (const n of places) count.set(word(n), (count.get(word(n)) ?? 0) + 1);
  const stops = [...count].sort((a, b) => b[1] - a[1])[0][0];
  return { places, used: places.filter((n) => word(n) !== stops), start: sum(dfu.subarray(0, 1024)) };
}

async function sketchFor(name, config) {
  const dir = join(WORK, 'sketch', name, 'ProffieOS');
  rmSync(dirname(dir), { recursive: true, force: true });
  cpSync(join(WORK, 'ProffieOS'), dir, { recursive: true });
  cpSync(config, join(dir, 'config/kyberstation.h'));
  const ino = join(dir, 'ProffieOS.ino');
  writeFileSync(ino, `#define CONFIG_FILE "config/kyberstation.h"\n${readFileSync(ino, 'utf8')}`);
  return dir;
}

async function makeBoard(id, board) {
  const fqbn = `proffieboard:stm32l4:${board.fqbn}`;

  // What the usual compiler makes, to know what is normal for this board.
  const normal = [];
  await all(
    board.references.map((file) => async () => {
      const out = join(WORK, 'usual', `${id}-${file}`);
      const dfu = join(out, 'ProffieOS.ino.dfu');
      if (!existsSync(dfu)) {
        const sketch = await sketchFor(`${id}-${file}`, join(root, 'firmware-configs', file));
        await run('arduino-cli', ['compile', '--fqbn', fqbn, '--build-path', out, sketch], big);
      }
      normal.push(table(readFileSync(dfu)));
    }),
    2,
  );
  for (const one of normal) {
    if (one.start !== normal[0].start || one.places.join() !== normal[0].places.join()) throw new Error('two usual builds start differently');
  }

  const out = join(WORK, 'usual', `${id}-${board.references[0]}`);
  const commands = JSON.parse(readFileSync(join(out, 'compile_commands.json'), 'utf8'));
  const ours = (arg) => arg.replaceAll(core, join(WORK, 'hw'));
  const parts = join(WORK, 'parts', id);
  rmSync(parts, { recursive: true, force: true });
  mkdirSync(parts, { recursive: true });

  // The board's own code.
  const jobs = [];
  let sketchArgs;
  for (const { arguments: args, file } of commands) {
    if (file.endsWith('ProffieOS.ino.cpp')) {
      sketchArgs = args;
      continue;
    }
    const keep = args.slice(0, -2).filter((a) => !['-flto', '-fdevirtualize-at-ltrans', '-g', '-MMD'].includes(a));
    jobs.push(() => run(keep[0], [...keep.slice(1).map(ours), '-o', join(parts, `core_${basename(file)}.o`)], big));
  }

  // The chip's library, which the core brings already made, but with LTO.
  const source = join(WORK, 'hw/system/STM32L4xx/Source');
  const makefile = readFileSync(join(source, 'Makefile'), 'utf8').replaceAll('\\\n', ' ');
  const list = (name) => new RegExp(`^${name} = (.*)$`, 'm').exec(makefile)[1].trim().split(/\s+/);
  const includes = list('INCLUDES').map((i) => `-I${resolve(source, i.slice(2))}`);
  const flags = '-mcpu=cortex-m4 -mthumb -c -Os -ffunction-sections -fdata-sections -nostdlib -ffast-math -w -D__FPU_PRESENT=1 -march=armv7e-m -mfpu=fpv4-sp-d16 -mfloat-abi=hard -mabi=aapcs -mslow-flash-data'.split(' ');
  const compile = (file, chip, to) => () =>
    run(tool('gcc'), [`-D${chip}`, ...flags, ...includes, ...(file.endsWith('.S') ? ['-x', 'assembler-with-cpp'] : ['-std=gnu11']), file, '-o', to], { ...big, cwd: source });
  const library = list('LSRCS').map((file) => [file, `lib_${basename(file)}.o`]);
  for (const [file, to] of library) jobs.push(compile(file, board.chip, join(parts, to)));
  jobs.push(compile(board.startup, board.chip, join(parts, `lib_${board.startup}.o`)));
  jobs.push(compile('boot_stm32l4xx.c', board.bootChip, join(parts, 'boot_stm32l433.o')));
  await all(jobs);

  // Clang's linker drops a table without this flag, and the chip then starts nothing.
  await run(tool('objcopy'), ['--set-section-flags', '.isr_vector=alloc,load,readonly,data', join(parts, `lib_${board.startup}.o`)]);
  // Notes for a way of installing that nobody uses, in a place the memory map no longer has.
  await run(tool('objcopy'), ['--remove-section=.iap_info', '--remove-section=.rel.iap_info', '--remove-section=.iap_prefix', join(parts, 'core_stm32l4_wiring.c.o')]);
  const members = library.map(([, to]) => to).sort();
  await run(tool('ar'), ['rcsD', 'liblib.a', ...members], { cwd: parts });
  for (const name of members) rmSync(join(parts, name));

  const lib = join(gcc, 'arm-none-eabi/lib', FLOAT);
  const own = join(inside(join(gcc, 'lib/gcc/arm-none-eabi')), FLOAT);
  for (const name of ['crt0.o', 'libc_nano.a', 'libm.a']) cpSync(join(lib, name), join(parts, name));
  for (const name of ['crti.o', 'crtbegin.o', 'crtfastmath.o', 'crtend.o', 'crtn.o', 'libgcc.a']) cpSync(join(own, name), join(parts, name));
  cpSync(join(core, 'system/CMSIS/Lib/libarm_cortexM4lf_math.a'), join(parts, 'libarm_cortexM4lf_math.a'));
  cpSync(join(WORK, 'hw/variants', board.variant, board.memoryMap), join(parts, 'memory.ld'));

  // ProffieOS and every header a config can ask for.
  const files = {};
  const header = (name) => /\.(h|hpp)$/.test(name);
  take(files, join(WORK, 'ProffieOS'), (n) => `sources/ProffieOS/${n}`, (n) => header(n) && !/^(doc|scripts|fontconvert|videotoblc|pov_tools)\//.test(n) && n !== 'config/kyberstation.h');
  for (const folder of ['cores/stm32l4', `variants/${board.variant}`, 'libraries', 'system/CMSIS/Include', 'system/STM32L4xx/Include']) {
    take(files, join(WORK, 'hw', folder), (n) => `sources/hw/${folder}/${n}`, (n) => header(n) && !n.includes('examples/'));
  }
  const device = 'system/CMSIS/Device/ST/STM32L4xx/Include';
  take(files, join(WORK, 'hw', device), (n) => `sources/hw/${device}/${n}`, (n) => ['stm32l4xx.h', 'system_stm32l4xx.h', `${board.chip.toLowerCase()}.h`].includes(n));
  const std = `c++/${basename(inside(join(gcc, 'arm-none-eabi/include/c++')))}`;
  take(files, join(gcc, 'arm-none-eabi/include'), (n) => `sources/gcc/${n}`, (n) =>
    n.startsWith('c++/')
      ? n.startsWith(`${std}/arm-none-eabi/`) ? n.startsWith(`${std}/arm-none-eabi/${FLOAT}/`) : !/\/(experimental|parallel|pstl|tr2|tr1|decimal|ext\/pb_ds)\//.test(n)
      : true,
  );
  files['sources/ProffieOS.ino.cpp'] = Buffer.from(
    readFileSync(join(out, 'sketch/ProffieOS.ino.cpp'), 'utf8').replace(/^#line (\d+) ".*"$/gm, '#line $1 "ProffieOS.ino"'),
  );
  take(files, parts, (n) => `parts/${n}`, () => true);

  // Clang doesn't know these, or means something else by them.
  const drop = ['-flto', '-fdevirtualize-at-ltrans', '-mslow-flash-data', '-fsingle-precision-constant', '-MMD', '-g', '-felide-constructors'];
  const from = sketchArgs.slice(1, sketchArgs.indexOf('-o') - 1).filter((a) => !drop.includes(a) && !/ProffieOS\.ino\.cpp$/.test(a));
  const names = Object.keys(files);
  const clang = [
    '--target=thumbv7em-none-eabihf',
    ...from.map((a) => (a === '-Os' ? '-O?' : a.replace(`-I${core}/`, '-Ihw/'))),
    '-w', '-nostdinc++', '-ferror-limit=40', '-Xclang', '-cl-single-precision-constant', '-fshort-enums',
    // Newlib takes its types from the compiler, and ProffieOS counts on GCC's.
    '-U__UINT32_TYPE__', '-D__UINT32_TYPE__=long unsigned int', '-U__INT32_TYPE__', '-D__INT32_TYPE__=long int',
    '-I', 'ProffieOS',
    ...[std, `${std}/arm-none-eabi/${FLOAT}`, `${std}/backward`].flatMap((i) => ['-isystem', `gcc/${i}`]),
    '-isystem', 'gcc', 'ProffieOS.ino.cpp',
  ];
  if (clang.filter((a) => a === '-O?').length !== 1 || clang.some((a) => a.includes(homedir()) || a.includes(WORK))) throw new Error(`strange arguments: ${clang.join(' ')}`);
  const objects = names.filter((n) => /^parts\/(core_|boot_|lib_).*\.o$/.test(n)).map((n) => n.slice(6)).sort();
  const link = [
    '-T', 'memory.ld', '--gc-sections', '--icf=safe', '-o', 'out.elf', 'crti.o', 'crtbegin.o', 'crt0.o', 'crtfastmath.o', 'design.o', ...objects,
    '--start-group', 'liblib.a', 'libarm_cortexM4lf_math.a', 'libc_nano.a', 'libm.a', 'libgcc.a', '--end-group', 'crtend.o', 'crtn.o',
  ];
  const recipe = {
    clang,
    link,
    config: 'ProffieOS/config/kyberstation.h',
    roomBytes: board.roomBytes,
    startBlock: normal[0].start,
    routines: { filled: normal[0].places, needed: normal[0].places.filter((n) => normal.every((one) => one.used.includes(n))) },
  };
  return { recipe, pack: tar(files), count: names.length };
}

console.log(`working in ${WORK}`);
if (!existsSync(join(WORK, 'ProffieOS'))) {
  execFileSync('git', ['-c', 'advice.detachedHead=false', 'clone', '--quiet', '--depth', '1', '--branch', REF, PROFFIEOS, join(WORK, 'ProffieOS')], { stdio: 'inherit' });
  rmSync(join(WORK, 'ProffieOS/.git'), { recursive: true, force: true });
}
rmSync(join(WORK, 'hw'), { recursive: true, force: true });
cpSync(core, join(WORK, 'hw'), { recursive: true });
const patch = (name, where) => execFileSync('patch', ['-p1', '-s', '-N', '-d', where, '-i', join(here, 'patches', name)], { stdio: 'inherit' });
patch('core-headers.patch', join(WORK, 'hw'));
patch('v3-memory-map.patch', join(WORK, 'hw'));
if (readFileSync(join(WORK, 'ProffieOS/styles/rgb.h'), 'utf8').includes('false, A >> 1')) patch('proffieos.patch', join(WORK, 'ProffieOS'));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
/** Written under a name that changes with what is in it, so nobody ever gets half of an old one. */
function put(name, ending, bytes) {
  const file = `${name}-${sum(bytes).slice(0, 12)}${ending}`;
  writeFileSync(join(OUT, file), bytes);
  return { file, bytes: bytes.length, sha256: sum(bytes) };
}
/** Tars with gzip. Not called that, because some servers and browsers unpack a .gz on the way. */
const packed = (bytes) => gzipSync(bytes, { level: 9 });

const wasm = readFileSync(join(COMPILER, 'llvm.wasm'));
const list = {
  version: 1,
  proffieos: REF.slice(1),
  compiler: { ...put('llvm', '.wasm', wasm), download: packed(wasm).length },
  headers: put('headers', '.pack', packed(tar(headersFrom(readFileSync(join(COMPILER, 'headers.tar')))))),
  boards: {},
};
for (const [id, board] of Object.entries(BOARDS)) {
  const { recipe, pack, count } = await makeBoard(id, board);
  list.boards[id] = { pack: put(id, '.pack', packed(pack)), recipe };
  console.log(`${id}: ${count} files, ${(list.boards[id].pack.bytes / 1e6).toFixed(2)} MB, routines it needs: ${recipe.routines.needed.length} of ${recipe.routines.filled.length}`);
}
writeFileSync(join(OUT, 'compiler.json'), JSON.stringify(list));
console.log(`compiler: ${(list.compiler.download / 1e6).toFixed(1)} MB to download\nwritten to ${OUT}`);
