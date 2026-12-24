#!/usr/bin/env node
/**
 * Follows every internal link and picture of the built website, under the
 * sub-path it is published at. Nothing else notices a link without that path:
 * it works on your computer and leads nowhere on the public site.
 *
 *   NEXT_PUBLIC_BASE_PATH=/KyberStation pnpm build && node scripts/check-site-links.mjs
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../apps/web/out', import.meta.url));
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '/KyberStation';
// These pages draw themselves in the browser, so their HTML lacks the target of "Skip to main content".
const DRAWN_LATER = /^(editor|m|s|gallery|docs\/design-system)\.html$/;

const pages = readdirSync(OUT, { recursive: true }).filter((f) => f.endsWith('.html'));
const isFile = (path) => existsSync(path) && statSync(path).isFile();
const fileFor = (path) => [path, `${path.replace(/\/$/, '')}.html`, join(path, 'index.html')].map((p) => join(OUT, p)).find(isFile);
const cache = new Map();
const ids = (file) => {
  if (!cache.has(file)) cache.set(file, new Set([...readFileSync(file, 'utf8').matchAll(/\bid="([^"]+)"/g)].map((m) => m[1])));
  return cache.get(file);
};

let count = 0;
const wrong = [];
for (const page of pages) {
  const html = readFileSync(join(OUT, page), 'utf8');
  for (const url of new Set([...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => decodeURIComponent(m[1].replaceAll('&amp;', '&'))))) {
    if (/^(https?|mailto|data):/.test(url)) continue;
    count++;
    const say = (why) => wrong.push(`${page}: ${url} ${why}`);
    const [address, anchor] = url.split('#');
    let file = join(OUT, page);
    if (address) {
      if (address !== BASE && !address.startsWith(`${BASE}/`)) { say(`does not start with ${BASE}`); continue; }
      file = fileFor(address.slice(BASE.length).split('?')[0] || '/');
      if (!file) { say('is not there'); continue; }
    }
    if (anchor && !DRAWN_LATER.test(relative(OUT, file)) && !ids(file).has(anchor)) say('has no such place on the page');
  }
}
if (pages.length < 10 || count < 100) wrong.push(`only ${pages.length} pages and ${count} links found: is the site built?`);
console.log(wrong.length ? wrong.join('\n') : `${count} links on ${pages.length} pages lead somewhere`);
process.exit(wrong.length ? 1 : 0);
