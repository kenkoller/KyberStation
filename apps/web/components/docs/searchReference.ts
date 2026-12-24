/** One line of a list: a name, what it means, and its key if it has one. */
export interface ReferenceItem {
  name?: string;
  text: string;
  /** Keyboard keys, shown in front. */
  keys?: string;
}

export interface ReferenceLink {
  label: string;
  /** A page of the site, a `#section`, or a full address. */
  href: string;
}

export interface ReferencePart {
  /** For links to this part. */
  id?: string;
  title?: string;
  text?: readonly string[];
  items?: readonly ReferenceItem[];
  links?: readonly ReferenceLink[];
}

export interface ReferenceSection {
  id: string;
  title: string;
  parts: readonly ReferencePart[];
}

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u2019/g, "'")
    .toLowerCase();

/**
 * The parts of the reference that hold every word of the query. A word may
 * also be in the title above a line, so "wave ignition" finds Pulse Wave.
 */
export function searchReference(
  sections: readonly ReferenceSection[],
  query: string,
): { sections: readonly ReferenceSection[]; matches: number } {
  const words = plain(query).split(/\s+/).filter(Boolean);
  let matches = 0;
  const found: ReferenceSection[] = [];
  for (const section of sections) {
    const parts: ReferencePart[] = [];
    for (const part of section.parts) {
      const above = `${section.title} ${part.title ?? ''} `;
      const hit = (text: string) => {
        const all = plain(above + text);
        return words.every((word) => all.includes(word));
      };
      const text = part.text?.filter(hit);
      const items = part.items?.filter((i) => hit(`${i.name ?? ''} ${i.keys ?? ''} ${i.text}`));
      const links = part.links?.filter((l) => hit(l.label));
      const count = (text?.length ?? 0) + (items?.length ?? 0) + (links?.length ?? 0);
      if (count === 0) continue;
      matches += count;
      parts.push({ ...part, text, items, links: links?.length ? links : text?.length ? part.links : undefined });
    }
    if (parts.length > 0) found.push({ ...section, parts });
  }
  return { sections: found, matches };
}
