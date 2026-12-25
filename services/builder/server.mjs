#!/usr/bin/env node
// The builder: the app sends a config.h, and gets back the software for the
// saber. It keeps nothing but a few recent results in memory.
//
//   POST /build   config.h as text   → ProffieOS.ino.dfu
//   GET  /        what it builds with, and how busy it is
//
//   PORT           default 4410
//   HOST           default 127.0.0.1, so only this computer can reach it
//   WORK_DIR       where ProffieOS is unpacked and built
//   PROFFIEOS_SRC  repository to get ProffieOS from, a URL or a folder
//   ALLOW_ORIGINS  sites that may use it, separated by commas

import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkConfig, MAX_BYTES } from './guard.mjs';
import { BuildError, createToolchain, PROFFIEOS_SOURCE, PROFFIEOS_VERSION } from './toolchain.mjs';

const MAX_WAITING = 10;
const KEEP_RESULTS = 20;
const THIS_COMPUTER = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const STATUS = { 'not-allowed': 400, compile: 422, 'too-big': 422, busy: 503, 'too-slow': 504, broken: 500 };

function readBody(req) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let size = 0;
    req.on('data', (part) => {
      size += part.length;
      if (size <= MAX_BYTES) parts.push(part);
    });
    req.on('end', () => resolve(size > MAX_BYTES ? null : Buffer.concat(parts).toString('utf8')));
    req.on('error', reject);
  });
}

export function createBuilder({ toolchain, allowOrigins = [], log = () => {} }) {
  /** Recent results, oldest first. */
  const results = new Map();
  /** One build at a time: two would only make both slower. */
  let last = Promise.resolve();
  let waiting = 0;

  function build(config, board, stillWanted) {
    waiting++;
    const job = last.then(async () => {
      try {
        if (!stillWanted()) return null;
        return await toolchain.build(config, board);
      } finally {
        waiting--;
      }
    });
    last = job.catch(() => {});
    return job;
  }

  async function answer(req, res) {
    const origin = req.headers.origin;
    if (origin) {
      if (!THIS_COMPUTER.test(origin) && !allowOrigins.includes(origin)) {
        res.writeHead(403).end();
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      res.setHeader('Access-Control-Allow-Private-Network', 'true');
      res.writeHead(204).end();
      return;
    }
    const say = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
    };
    const { pathname } = new URL(req.url, 'http://builder');
    if (req.method === 'GET' && pathname === '/') {
      say(200, { proffieos: PROFFIEOS_VERSION, source: `${PROFFIEOS_SOURCE}/tree/${PROFFIEOS_VERSION}`, waiting });
      return;
    }
    if (req.method !== 'POST' || pathname !== '/build') {
      say(404, { problem: 'not-found' });
      return;
    }

    const refuse = (problem, extra = {}) => say(STATUS[problem], { problem, ...extra });
    const config = await readBody(req);
    if (config === null) return refuse('not-allowed', { why: 'The settings file is too long.' });
    const checked = checkConfig(config, toolchain.hasHeader);
    if (checked.problem) return refuse('not-allowed', { why: checked.problem });

    const key = createHash('sha256').update(config).digest('hex');
    let firmware = results.get(key);
    const started = Date.now();
    if (!firmware) {
      if (waiting >= MAX_WAITING) return refuse('busy');
      try {
        firmware = await build(config, checked.board, () => !res.destroyed);
      } catch (err) {
        if (!(err instanceof BuildError)) throw err;
        log(`${key.slice(0, 8)} ${err.problem}`);
        return refuse(err.problem, { lines: err.lines });
      }
      if (!firmware) return;
      results.set(key, firmware);
      if (results.size > KEEP_RESULTS) results.delete(results.keys().next().value);
    }
    log(`${key.slice(0, 8)} ${firmware.length} bytes for a ${checked.board} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
    res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': firmware.length }).end(firmware);
  }

  return createServer((req, res) => {
    answer(req, res).catch((err) => {
      log(`broken: ${err.stack ?? err}`);
      if (res.headersSent) res.destroy();
      else res.writeHead(500, { 'Content-Type': 'application/json' }).end(JSON.stringify({ problem: 'broken' }));
    });
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { PORT = '4410', HOST = '127.0.0.1', WORK_DIR, PROFFIEOS_SRC, ALLOW_ORIGINS = '' } = process.env;
  const toolchain = createToolchain({
    workDir: WORK_DIR ?? path.join(tmpdir(), 'kyberstation-builder'),
    ...(PROFFIEOS_SRC && { source: PROFFIEOS_SRC }),
  });
  await toolchain.prepare();
  const server = createBuilder({
    toolchain,
    allowOrigins: ALLOW_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
    log: (line) => console.log(`${new Date().toISOString()} ${line}`),
  });
  server.listen(Number(PORT), HOST, () => console.log(`Builder ready on http://${HOST}:${PORT}, ProffieOS ${PROFFIEOS_VERSION}`));
}
