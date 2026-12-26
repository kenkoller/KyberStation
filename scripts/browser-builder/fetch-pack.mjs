// Fetches the compiler for the browser, so that a site has the one button. The
// files are too big for git; they are kept with a release of
// github.com/kenkoller/kyberstation-compiler, and live-pack.json here says
// which files they are. Anything that differs by one byte stops it.
//
//   node scripts/browser-builder/fetch-pack.mjs
//
//   FROM   a folder with the files, instead of the release
//   OUT    where they go   (default: apps/web/public/compiler)
//
// After a new pack was made and tried (make-pack.mjs):
//
//   node scripts/browser-builder/fetch-pack.mjs --note <release> <folder>   writes live-pack.json
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const NOTE = join(here, 'live-pack.json');
const RELEASES = 'https://github.com/kenkoller/kyberstation-compiler/releases/download';
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

if (process.argv[2] === '--note') {
  const [release, folder] = process.argv.slice(3);
  const files = readdirSync(folder)
    .filter((name) => !name.startsWith('.'))
    .sort()
    .map((name) => {
      const bytes = readFileSync(join(folder, name));
      return { name, bytes: bytes.length, sha256: sha256(bytes) };
    });
  const list = JSON.parse(readFileSync(join(folder, 'compiler.json'), 'utf8'));
  for (const part of [list.compiler, list.headers, ...Object.values(list.boards).map((b) => b.pack)]) {
    if (!files.some((f) => f.name === part.file && f.sha256 === part.sha256)) throw new Error(`${part.file} is missing or not what compiler.json says`);
  }
  writeFileSync(NOTE, `${JSON.stringify({ release, files }, null, 2)}\n`);
  console.log(`${files.length} files of ${release} noted`);
  process.exit();
}

const { release, files } = JSON.parse(readFileSync(NOTE, 'utf8'));
const out = resolve(process.env.OUT ?? join(here, '../../apps/web/public/compiler'));

async function get(name) {
  if (process.env.FROM) return readFileSync(join(process.env.FROM, name));
  const url = `${RELEASES}/${release}/${name}`;
  for (let left = 3; ; left--) {
    try {
      const answer = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
      return Buffer.from(await answer.arrayBuffer());
    } catch (err) {
      if (left === 1) throw err;
      console.log(`${name}: ${err.message}, trying again`);
      await new Promise((done) => setTimeout(done, 5000));
    }
  }
}

// All of them first: half a compiler is worse than none.
const got = await Promise.all(
  files.map(async ({ name, bytes: size, sha256: sum }) => {
    const bytes = await get(name);
    if (bytes.length !== size || sha256(bytes) !== sum) throw new Error(`${name} is not the file that was tried`);
    return [name, bytes];
  }),
);
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const [name, bytes] of got) writeFileSync(join(out, name), bytes);
console.log(`${got.length} files of ${release}, ${(got.reduce((all, [, b]) => all + b.length, 0) / 1e6).toFixed(0)} MB, in ${out}`);
