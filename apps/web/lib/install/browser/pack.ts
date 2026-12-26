// Getting the compiler and a board's files from our site. They are kept in the
// browser, so it happens once, and checked, because they end up on a saber.

import { sha256, type Recipe } from './make';

export interface PackFile {
  file: string;
  bytes: number;
  sha256: string;
}

export type BoardId = 'v2' | 'v3';

/** compiler.json, written by scripts/browser-builder/make-pack.mjs. */
export interface CompilerList {
  version: 1;
  proffieos: string;
  compiler: PackFile;
  headers: PackFile;
  boards: Partial<Record<BoardId, { pack: PackFile; recipe: Recipe }>>;
}

const STORE = 'kyberstation-compiler';
/** A name for the software that was built last, next to the files it was built from. */
const lastBuilt = (folder: string, key: string) => `${folder}built/${key}`;

/** The browser's own storage, or null where it has none, such as in some private windows. */
const openStore = () => (globalThis.caches ? caches.open(STORE).catch(() => null) : Promise.resolve(null));

export async function getList(folder: string): Promise<CompilerList | null> {
  // Always the newest: it names the other files.
  const answer = await fetch(`${folder}compiler.json`, { cache: 'no-cache' });
  if (!answer.ok) return null;
  const list = (await answer.json().catch(() => null)) as CompilerList | null;
  return list?.version === 1 ? list : null;
}

async function download(url: string, size: number, onBytes: (bytes: number) => void): Promise<Uint8Array> {
  const answer = await fetch(url);
  if (!answer.ok || !answer.body) throw new Error(`${url} answered ${answer.status}`);
  const all = new Uint8Array(size);
  let at = 0;
  const reader = answer.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.length > size) throw new Error(`${url} is bigger than it should be`);
    all.set(value, at);
    at += value.length;
    onBytes(value.length);
  }
  if (at !== size) throw new Error(`${url} stopped halfway`);
  return all;
}

/** The files, in the order asked for. `onPart` is only called when something has to be downloaded. */
export async function getFiles(folder: string, wanted: readonly PackFile[], onPart: (part: number) => void): Promise<Uint8Array[]> {
  const store = await openStore();
  const urls = wanted.map(({ file }) => new URL(folder + file, location.href).href);
  const kept = await Promise.all(urls.map((url) => store?.match(url)));
  const missing = wanted.reduce((sum, { bytes }, i) => sum + (kept[i] ? 0 : bytes), 0);
  let got = 0;
  const onBytes = (bytes: number) => onPart((got += bytes) / missing);
  if (missing > 0) onPart(0);
  return Promise.all(
    wanted.map(async ({ bytes: size, sha256: sum }, i) => {
      const url = urls[i]!;
      const old = await kept[i]?.arrayBuffer().catch(() => null);
      if (old && (await sha256(new Uint8Array(old))) === sum) return new Uint8Array(old);
      const bytes = await download(url, size, kept[i] ? () => {} : onBytes);
      if ((await sha256(bytes)) !== sum) throw new Error(`${url} was damaged on the way`);
      // Full storage only means that the next time takes longer.
      await store?.put(url, new Response(bytes as Uint8Array<ArrayBuffer>)).catch(() => undefined);
      return bytes;
    }),
  );
}

/** Throws away what an older version of the site left. */
export async function forgetOthers(folder: string, wanted: readonly PackFile[]): Promise<void> {
  const store = await openStore();
  if (!store) return;
  const here = new URL(folder, location.href).href;
  const keep = new Set(wanted.map(({ file }) => here + file));
  for (const { url } of await store.keys()) {
    if (url.startsWith(here) && !url.startsWith(`${here}built/`) && !keep.has(url)) await store.delete(url);
  }
}

/** The last software that was built, when it was from exactly this. Trying again then takes no time. */
export async function getBuilt(folder: string, key: string): Promise<Uint8Array | null> {
  const kept = await (await openStore())?.match(new URL(lastBuilt(folder, key), location.href).href);
  return kept ? new Uint8Array(await kept.arrayBuffer()) : null;
}

export async function keepBuilt(folder: string, key: string, software: Uint8Array): Promise<void> {
  const store = await openStore();
  if (!store) return;
  const here = new URL(`${folder}built/`, location.href).href;
  for (const request of await store.keys()) if (request.url.startsWith(here)) await store.delete(request);
  await store
    .put(new URL(lastBuilt(folder, key), location.href).href, new Response(software as Uint8Array<ArrayBuffer>))
    .catch(() => undefined);
}
