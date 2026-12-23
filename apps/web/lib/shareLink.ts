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
 * Copies a link that opens this design. Rejects with a `ShareLinkLoadError`
 * when the encoder can't be downloaded, and otherwise when the clipboard is
 * blocked.
 */
export async function copyShareLink(config: BladeConfig): Promise<void> {
  const { encodeGlyphFromConfig } =
    glyphs ??
    (await loadGlyphs().catch((cause: unknown) => {
      throw new ShareLinkLoadError('Could not load the link encoder', { cause });
    }));
  await navigator.clipboard.writeText(editorShareUrl(encodeGlyphFromConfig(config)));
}
