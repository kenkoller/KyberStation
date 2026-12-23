import type { BladeConfig } from '@kyberstation/engine';
import { editorShareUrl } from '@/lib/basePath';
import { encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';

/** Copies a link that opens this design. Rejects when the clipboard is blocked. */
export async function copyShareLink(config: BladeConfig): Promise<void> {
  await navigator.clipboard.writeText(editorShareUrl(encodeGlyphFromConfig(config)));
}
