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

export class ShareLinkLoadError extends Error {}

/**
 * Copies a link that opens this design, or shows it to copy by hand when the
 * browser blocks the clipboard. Rejects with a `ShareLinkLoadError` when the
 * encoder can't be downloaded.
 */
export async function copyShareLink(config: BladeConfig): Promise<'copied' | 'shown'> {
  const { encodeGlyphFromConfig } =
    glyphs ??
    (await loadGlyphs().catch((cause: unknown) => {
      throw new ShareLinkLoadError('Could not load the link encoder', { cause });
    }));
  const link = editorShareUrl(encodeGlyphFromConfig(config));
  try {
    await navigator.clipboard.writeText(link);
    return 'copied';
  } catch {
    window.prompt('Your browser does not let this page copy. Copy the link from here:', link);
    return 'shown';
  }
}
