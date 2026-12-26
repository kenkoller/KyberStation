// Builds config.h files with the browser's compiler and the code the page
// uses, in Node. Prints how long each took, its size and its setting.
//
//   node scripts/browser-builder/build.mjs [--out <folder>] <config.h> ...
//
//   PACK   the pack to use   (default: apps/web/public/compiler)
//   NOW    the time to build at, as 2026-12-25T22:40:06Z: the same time gives the same bytes
//   LOOK=1 only looks for errors, which takes a few seconds
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

// The page's code names its neighbors without an ending.
registerHooks({
  resolve: (specifier, context, next) => next(/^\.\/\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
});
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const { errorLines, makeSoftware, sortPack } = await import(join(root, 'apps/web/lib/install/browser/make.ts'));
const { run, untar } = await import(join(root, 'apps/web/lib/install/browser/wasi.ts'));

if (process.env.NOW) Date.now = () => Date.parse(process.env.NOW);
const args = process.argv.slice(2);
const out = args[0] === '--out' ? args.splice(0, 2)[1] : null;
const pack = process.env.PACK ?? join(root, 'apps/web/public/compiler');
const list = JSON.parse(readFileSync(join(pack, 'compiler.json'), 'utf8'));
const read = (part) => new Uint8Array(readFileSync(join(pack, part.file)));
const files = (part) => untar(new Uint8Array(gunzipSync(read(part))));
const compiler = await WebAssembly.compile(read(list.compiler));

let failed = 0;
for (const config of args) {
  const text = readFileSync(config, 'utf8');
  const board = text.includes('proffieboard_v2_config.h') ? 'v2' : 'v3';
  const name = basename(config, '.h');
  if (!list.boards[board]) {
    console.log(`SKIP ${name} (no pack for ${board})`);
    continue;
  }
  const kit = { compiler, run, recipe: list.boards[board].recipe, ...sortPack(files(list.headers), files(list.boards[board].pack)) };
  const began = performance.now();
  if (process.env.LOOK) {
    const sources = { ...kit.sources, [kit.recipe.config]: new TextEncoder().encode(text) };
    const { code, log } = run(compiler, ['clang', ...kit.recipe.clang.filter((a) => a !== '-O?' && a !== '-c'), '-fsyntax-only'], sources);
    if (code) failed++;
    console.log(`${code ? 'FAIL' : 'ok  '} ${name} ${((performance.now() - began) / 1000).toFixed(1)} s${code ? `\n  ${errorLines(log).join('\n  ')}` : ''}`);
    continue;
  }
  try {
    const { software, setting, memory } = await makeSoftware(kit, text);
    // The same whenever it was made.
    const undated = Buffer.from(software).toString('latin1').replace(/[A-Z][a-z]{2} [ \d]\d 20\d\d|\d\d:\d\d:\d\d/g, '');
    const sum = createHash('sha256').update(undated, 'latin1').digest('hex').slice(0, 12);
    console.log(`ok   ${name} ${setting} ${software.length} bytes ${sum} ${((performance.now() - began) / 1000).toFixed(1)} s ${Math.round(memory / 1e6)} MB`);
    if (out) writeFileSync(join(out, `${name}.bin`), software);
  } catch (err) {
    failed++;
    console.log(`FAIL ${name} ${err.trouble ?? err.message} ${((performance.now() - began) / 1000).toFixed(1)} s\n  ${(err.lines ?? [err.stack]).join('\n  ')}`);
  }
}
process.exit(failed ? 1 : 0);
