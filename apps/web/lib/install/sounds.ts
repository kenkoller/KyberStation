// Which sounds each preset gets. A preset whose folder isn't on the card has no
// sounds, and the saber says "font directory not found" at every change to it.

interface Named {
  presetName: string;
  fontName: string;
}

/** "Vader_KP_R1" and "Darth Vader" share the word "vader". */
const words = (name: string): string[] =>
  name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 2 && !['the', 'and', 'font', 'saber', 'darth'].includes(w));

/** The preset's own folder, as it is called on the card. */
const ownFolder = (fontName: string, onCard: readonly string[]) => {
  const own = fontName.split(';')[0]!.trim().toLowerCase();
  return onCard.find((f) => f.toLowerCase() === own);
};

/**
 * A folder on the card for each preset: the one it asks for when it is there,
 * else one with a word of its name in it, else the next one that isn't used yet.
 */
export function soundsFor(presets: readonly Named[], onCard: readonly string[]): string[] {
  if (onCard.length === 0) return presets.map((p) => p.fontName);
  const first = presets.map((p) => {
    const own = ownFolder(p.fontName, onCard);
    if (own) return own;
    const name = new Set(words(p.presetName));
    return onCard.find((f) => words(f).some((w) => name.has(w)));
  });
  const used = new Set(first.filter(Boolean));
  const free = onCard.filter((f) => !used.has(f));
  let next = 0;
  return first.map((folder) => folder ?? (free.length > 0 ? free[next++ % free.length]! : onCard[next++ % onCard.length]!));
}
