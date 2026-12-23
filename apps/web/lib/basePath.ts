/**
 * The site deploys under a sub-path on GitHub Pages (`/KyberStation`).
 * Next's `<Link>` and router add that prefix themselves; raw URL strings
 * (`window.location`, `fetch`, `new Worker`, share links) do not, so they
 * must go through these helpers or they 404 in production.
 *
 * `process.env.NEXT_PUBLIC_BASE_PATH` is written out in full so Next can
 * inline it at build time.
 */
export function withBasePath(path: string): string {
  return `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path}`;
}

/** Absolute share link that opens a Kyber Glyph in the editor. */
export function editorShareUrl(glyph: string): string {
  return `${window.location.origin}${withBasePath('/editor')}?s=${encodeURIComponent(glyph)}`;
}

/** True when the browser is on app route `route` (e.g. `/editor`), whatever the base path. */
export function isOnRoute(route: string): boolean {
  return window.location.pathname.replace(/(\.html|\/)$/, '') === withBasePath(route);
}

/**
 * GitHub Pages serves `/editor` but not `/editor/`. Returns where a
 * trailing-slash address was meant to go, or null if it's a real 404.
 */
export function withoutTrailingSlash(
  location: Pick<Location, 'pathname' | 'search' | 'hash'>,
): string | null {
  const { pathname, search, hash } = location;
  if (!pathname.endsWith('/') || pathname === '/' || pathname === withBasePath('/')) return null;
  return `${pathname.replace(/\/+$/, '')}${search}${hash}`;
}
