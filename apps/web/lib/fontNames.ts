// Sound-font folder naming shared by the preset lists and the exporters.

/** Turn a design name into a font folder name ("Obi-Wan ANH" → "obi-wan_anh"). */
export function sanitizeFontName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .substring(0, 32) || 'font';
}

function fontSegments(fontName: string | undefined, index: number): string[] {
  const segments = (fontName ?? '').split(';').map((s) => s.trim()).filter(Boolean);
  return segments.length > 0 ? segments : [`font${index + 1}`];
}

/** A preset's font with the `font1`, `font2`, … fallback when none is set. */
export function fontNameOrDefault(fontName: string | undefined, index: number): string {
  return fontSegments(fontName, index).join(';');
}

/** Main font folder of a preset, as named by the user ("Graflex;common" → "Graflex"). */
export function primaryFontFolder(fontName: string | undefined, index: number): string {
  return fontSegments(fontName, index)[0];
}

export interface ExportFont {
  /** Font string for config.h. May be a ProffieOS search path ("Graflex;common"). */
  configName: string;
  /** Folder that holds the font. Always the first entry of `configName`. */
  folder: string;
  /** The folder is already on the card, under exactly this name. */
  onCard: boolean;
}

/**
 * One font name for both config.h and the exported folder. ProffieOS opens
 * the folder by the name in config.h, so the two must never differ.
 *
 * A font already on the card keeps its own name, spaces included. Anything
 * else is reduced to characters the card writer accepts.
 */
export function resolveExportFont(
  fontName: string | undefined,
  index: number,
  foldersOnCard: readonly string[] = [],
): ExportFont {
  const resolved = fontSegments(fontName, index).map((segment) => {
    const existing = foldersOnCard.find((f) => f.toLowerCase() === segment.toLowerCase());
    return { name: existing ?? segment.replace(/[^a-zA-Z0-9_-]/g, '_'), onCard: !!existing };
  });
  return {
    configName: resolved.map((r) => r.name).join(';'),
    folder: resolved[0].name,
    onCard: resolved[0].onCard,
  };
}
