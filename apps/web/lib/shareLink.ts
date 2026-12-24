import type { BladeConfig } from '@kyberstation/engine';
import { editorShareUrl } from '@/lib/basePath';

type Glyphs = typeof import('@/lib/sharePack/kyberGlyph');
let glyphs: Glyphs | null = null;

async function loadGlyphs(): Promise<Glyphs> {
  return (glyphs ??= await import('@/lib/sharePack/kyberGlyph'));
}

/**
 * Fetches the link encoder ahead of a click. Safari allows a clipboard write
 * only right after one, so the download shouldn't sit in between.
 */
export function preloadShareLink(): void {
  loadGlyphs().catch(() => {});
}

/** The link encoder couldn't be downloaded. */
export class ShareLinkLoadError extends Error {}
export class ShareLinkTooLongError extends Error {}

/** Web servers commonly refuse addresses of 8 KB and more. Only long code of one's own gets there. */
const MAX_LINK = 7500;

function linkWith({ encodeGlyphFromConfig }: Glyphs, config: BladeConfig): string {
  const link = editorShareUrl(encodeGlyphFromConfig(config));
  if (link.length > MAX_LINK) throw new ShareLinkTooLongError();
  return link;
}

const encoder = () =>
  loadGlyphs().catch((cause: unknown) => {
    throw new ShareLinkLoadError('Could not load the link encoder', { cause });
  });

/** A link that opens this design, with the whole design in it. */
export async function shareLink(config: BladeConfig): Promise<string> {
  return linkWith(glyphs ?? (await encoder()), config);
}

/** Copies that link, or shows it to copy by hand when the browser blocks the clipboard. */
export async function copyShareLink(config: BladeConfig): Promise<'copied' | 'shown'> {
  // No `await` once the encoder is there: Safari wants the write inside the click.
  const link = linkWith(glyphs ?? (await encoder()), config);
  try {
    await navigator.clipboard.writeText(link);
    return 'copied';
  } catch {
    window.prompt('Your browser does not let this page copy. Copy the link from here:', link);
    return 'shown';
  }
}
