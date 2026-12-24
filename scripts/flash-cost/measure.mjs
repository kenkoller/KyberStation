// Builds every firmware in builds.mjs with the real toolchain and notes its size.
//
//   PROFFIEOS_SRC=$HOME/ProffieOS node scripts/flash-cost/measure.mjs <work-dir> [ids]
//
// Needs built packages and arduino-cli with the proffieboard:stm32l4 core.
// One build at a time, about 10 s each. Stops and resumes: finished builds are
// kept in <work-dir>/sizes.jsonl. Then run fit.mjs on the same folder.
// `ids` is a pattern: only builds it matches, to add some to sizes.json.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { builds } from './builds.mjs';

const work = resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('usage: measure.mjs <work-dir> [ids]');
const wanted = new RegExp(process.argv[3] ?? '');
mkdirSync(work, { recursive: true });
const sketch = join(work, 'ProffieOS');
if (!existsSync(sketch)) {
  const source = process.env.PROFFIEOS_SRC ?? 'https://github.com/profezzorn/ProffieOS.git';
  execFileSync('git', ['-c', 'advice.detachedHead=false', 'clone', '--quiet', '--branch', process.env.PROFFIEOS_REF ?? 'v7.12', source, sketch]);
  const ino = join(sketch, 'ProffieOS.ino');
  writeFileSync(ino, `#define CONFIG_FILE "config/kyberstation.h"\n${readFileSync(ino, 'utf8')}`);
}

const log = join(work, 'sizes.jsonl');
const done = new Set(existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).id) : []);
const start = Date.now();
for (const [i, { use, id, designs, config }] of builds.entries()) {
  if (done.has(id) || !wanted.test(id)) continue;
  writeFileSync(join(sketch, 'config/kyberstation.h'), config);
  const v2 = config.includes('proffieboard_v2_config.h');
  const board = v2 ? 'ProffieboardV2-L433CC:dosfs=sdspi' : 'ProffieboardV3-L452RE:dosfs=sdmmc1';
  const { stdout, stderr } = spawnSync(
    'arduino-cli',
    ['compile', '--fqbn', `proffieboard:stm32l4:${board},usb=cdc_msc`, '--build-path', join(work, v2 ? 'out-v2' : 'out'), sketch],
    { encoding: 'utf8', maxBuffer: 1 << 28 },
  );
  const bytes = Number(/Sketch uses (\d+) bytes/.exec(stdout)?.[1] ?? 0) || null;
  if (!bytes && !/will not fit in region/.test(stderr)) console.log(stderr.split('\n').filter((l) => /error/i.test(l)).slice(0, 5).join('\n'));
  appendFileSync(log, `${JSON.stringify({ use, id, bytes, codes: designs.map((d) => d.code) })}\n`);
  console.log(`${i + 1}/${builds.length} ${id}: ${bytes ?? 'did not build or fit'} (${Math.round((Date.now() - start) / 1000)} s)`);
}
