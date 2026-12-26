// The page's side of cable-check: see run.sh.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { Readable, Writable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const codegen = pathToFileURL(join(root, 'packages/codegen/dist/index.js')).href;
// The page's code names its neighbors without an ending, and our packages by name.
registerHooks({
  resolve: (specifier, context, next) =>
    next(specifier === '@kyberstation/codegen' ? codegen : /^\.\/\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const [what, where] = process.argv.slice(2);

if (what === 'commands') {
  const { withCable } = await import(codegen);
  writeFileSync(where, withCable(''));
  process.exit();
}

const { openTalk, SILENCE } = await import(join(root, 'apps/web/lib/install/saberTalk.ts'));
const { cardShared, CardProblem, putOnCard, shareCard, sumOf } = await import(join(root, 'apps/web/lib/install/cable.ts'));
SILENCE.answered = 20;

const image = join(where, 'card.img');
const run = (cmd, ...args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
/** Opens the image on this computer as a disk, for as long as the work takes. */
function asDisk(work) {
  const disk = run('hdiutil', 'attach', '-nomount', '-imagekey', 'diskimage-class=CRawDiskImage', image).trim().split(/\s/)[0];
  try {
    return work(disk);
  } finally {
    run('hdiutil', 'detach', disk);
  }
}
const newCard = (megabytes) => {
  rmSync(image, { force: true });
  writeFileSync(image, '');
  truncateSync(image, megabytes * 1024 * 1024);
  asDisk((disk) => run('newfs_msdos', '-F', megabytes < 64 ? '16' : '32', '-c', '1', '-v', 'GRAYSABER', disk));
};

/** A talk with a saber of its own, which takes the bytes no faster than it can. */
async function withSaber(work, ...args) {
  const saber = spawn(join(where, 'saber'), [image, ...args], { stdio: ['pipe', 'pipe', 'inherit'] });
  const ended = new Promise((done) => saber.on('exit', done));
  const port = {
    open: async () => {},
    close: async () => {},
    readable: Readable.toWeb(saber.stdout),
    writable: Writable.toWeb(saber.stdin),
  };
  const talk = await openTalk(port);
  try {
    return await work(talk);
  } finally {
    await talk.close().catch(() => {});
    saber.stdin.end();
    const code = await ended;
    if (code !== 0) throw new Error(`the saber stopped with ${code}`);
  }
}

let failed = 0;
const check = (name, good, more = '') => {
  if (!good) failed++;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${more && ` (${more})`}`);
};
/** The same bytes every time, with every value and many line ends in them. */
const noise = (n, seed) => {
  let x = seed;
  return Uint8Array.from({ length: n }, () => ((x = (Math.imul(x, 1103515245) + 12345) >>> 0) >>> 16) & 255);
};

/** What this computer finds on the card, and whether it finds anything wrong with it. */
function lookOver(files) {
  const spot = join(where, 'mount');
  mkdirSync(spot, { recursive: true });
  return asDisk((disk) => {
    let verdict = '';
    try {
      verdict = run('fsck_msdos', '-n', disk);
    } catch (err) {
      verdict = `BAD ${err.stdout}`;
    }
    run('diskutil', 'mount', 'readOnly', '-mountPoint', spot, disk);
    const right = files.every(({ path, content }) => Buffer.compare(readFileSync(join(spot, path)), content) === 0);
    run('diskutil', 'unmount', disk);
    return { verdict, right };
  });
}

const names = [70_001, 16_384, 16_385, 1, 512, 131_072].map((n, i) => ({ path: `KNname0${i}/font.wav`, content: noise(n, i + 1) }));

newCard(128);
await withSaber(async (talk) => {
  check('the computer may not open the card at first', (await cardShared(talk)) === false);
  await shareCard(talk, true);
  check('it may when asked for', (await cardShared(talk)) === true);
  await shareCard(talk, false);
  check('and not any more after that', (await cardShared(talk)) === false);
  check('a file that is not there', (await talk.ask('kyber_sum nothing/font.wav')).includes('kyber_sum none'));

  const parts = [];
  await putOnCard(talk, names, (p) => parts.push(p));
  check('six files are on it', parts.at(-1) === 1 && parts.length === 18, `${parts.length} pieces`);
  parts.length = 0;
  await putOnCard(talk, names, (p) => parts.push(p));
  check('a second time sends nothing', parts.length === 0);

  // A shorter one in place of a longer one.
  names[0] = { ...names[0], content: noise(30_000, 99) };
  await putOnCard(talk, names, (p) => parts.push(p));
  check('a changed one is written anew', parts.length === 2);
});
const first = lookOver(names);
check('this computer reads the same files', first.right);
check('and finds nothing wrong with the card', !/BAD|lost|error|incorrect|invalid/i.test(first.verdict), first.verdict.trim().split('\n').at(-1));

newCard(128);
const large = [{ path: 'Font One/hum.wav', content: noise(3_000_000, 7) }, { path: 'Font One/tracks/theme one.wav', content: noise(200_000, 8) }];
const began = performance.now();
await withSaber((talk) => putOnCard(talk, large));
const second = lookOver(large);
check('large files, folders in folders and spaces in names', second.right && !/BAD/.test(second.verdict), `${Math.round((performance.now() - began) / 100) / 10} s`);

newCard(128);
let trouble = null;
// About one spoiled byte in every five pieces. Commands can be hit too.
await withSaber((talk) => putOnCard(talk, names).catch((err) => (trouble = err)), '80021');
check('bytes that arrive damaged are sent again', trouble === null && lookOver(names).right, trouble?.message);

newCard(5);
await withSaber((talk) => putOnCard(talk, [{ path: 'big/font.wav', content: noise(6_000_000, 3) }]).catch((err) => (trouble = err)));
check('a full card is noticed', trouble instanceof CardProblem && trouble.why === 'full', String(trouble));

const other = Buffer.from('123456789');
check('the sum is the usual CRC-32', sumOf(other) === 'CBF43926');
process.exit(failed ? 1 : 0);
