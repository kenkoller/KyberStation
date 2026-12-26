// Turns a config.h into ProffieOS.ino.dfu with the real Proffieboard tools.
// Needs arduino-cli with the proffieboard:stm32l4 core, like
// scripts/compile-check.
//
// The first build of a board takes a little longer. After that ProffieOS stays
// unpacked in the work folder and only the parts that use config.h are built
// again.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const PROFFIEOS_VERSION = 'v7.12';
export const PROFFIEOS_SOURCE = 'https://github.com/profezzorn/ProffieOS';

const BOARDS = {
  v2: 'proffieboard:stm32l4:ProffieboardV2-L433CC:dosfs=sdspi,usb=cdc_msc',
  v3: 'proffieboard:stm32l4:ProffieboardV3-L452RE:dosfs=sdmmc1,usb=cdc_msc',
};

export class BuildError extends Error {
  /** @param {'compile' | 'too-big' | 'too-slow'} problem @param {string[]} [lines] what the compiler said */
  constructor(problem, lines = []) {
    super(problem);
    this.problem = problem;
    this.lines = lines;
  }
}

/** Runs a program to its end; kills it and everything it started when it takes too long. */
function run(command, args, { timeoutMs }) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    let late = false;
    const keep = (chunk) => {
      if (output.length < 4_000_000) output += chunk;
    };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    const timer = setTimeout(() => {
      late = true;
      process.kill(-child.pid, 'SIGKILL');
    }, timeoutMs);
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0, late, output });
    });
  });
}

/** The compiler's errors, without the folders of this computer. */
export function errorLines(output) {
  const lines = output
    .split('\n')
    .filter((line) => /\berror:/.test(line))
    .map((line) => line.replace(/(?:[\w.-]*\/)+/g, '').slice(0, 300));
  return [...new Set(lines)].slice(0, 8);
}

/** The program is fine but bigger than the board. */
const doesNotFit = (output) =>
  /will not fit in region|text section exceeds available space/.test(output) &&
  !output.split('\n').some((line) => line.includes('error:') && !line.includes('collect2: error: ld returned'));

export function createToolchain({
  workDir,
  source = `${PROFFIEOS_SOURCE}.git`,
  arduinoCli = 'arduino-cli',
  timeoutMs = 150_000,
}) {
  const original = path.join(workDir, 'ProffieOS');

  return {
    async prepare() {
      if (existsSync(path.join(original, 'ProffieOS.ino'))) return;
      await mkdir(workDir, { recursive: true });
      const args = ['-c', 'advice.detachedHead=false', 'clone', '--quiet', '--depth', '1', '--branch', PROFFIEOS_VERSION, source, original];
      const { ok, output } = await run('git', args, { timeoutMs: 300_000 });
      if (!ok) throw new Error(`Could not get ProffieOS ${PROFFIEOS_VERSION}: ${output.trim()}`);
    },

    hasHeader: (header) => existsSync(path.join(original, header)),

    /** @returns {Promise<Buffer>} ProffieOS.ino.dfu, boot block included */
    async build(config, board) {
      const home = path.join(workDir, board);
      // The sketch folder must be called ProffieOS.
      const sketch = path.join(home, 'ProffieOS');
      const out = path.join(home, 'out');
      const result = path.join(out, 'ProffieOS.ino.dfu');
      if (!existsSync(path.join(sketch, 'config', 'kyberstation.h'))) {
        await rm(home, { recursive: true, force: true });
        await cp(original, sketch, { recursive: true, filter: (from) => path.basename(from) !== '.git' });
        const ino = await readFile(path.join(original, 'ProffieOS.ino'), 'utf8');
        await writeFile(path.join(sketch, 'ProffieOS.ino'), `#define CONFIG_FILE "config/kyberstation.h"\n${ino}`);
      }
      await writeFile(path.join(sketch, 'config', 'kyberstation.h'), config);
      // An older result must never pass for this one.
      await rm(result, { force: true });

      const args = ['compile', '--fqbn', BOARDS[board], '--build-path', out, sketch];
      const { ok, late, output } = await run(arduinoCli, args, { timeoutMs });
      if (late) {
        // What was being written may be half a file, so start afresh next time.
        await rm(home, { recursive: true, force: true });
        throw new BuildError('too-slow');
      }
      if (!ok) throw doesNotFit(output) ? new BuildError('too-big') : new BuildError('compile', errorLines(output));
      return readFile(result);
    },
  };
}
