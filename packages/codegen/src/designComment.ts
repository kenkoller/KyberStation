// ─── The design behind generated code ───
//
// Style code can't say everything about a design (several styles compile to the
// same templates), so an export carries the design itself in a comment. Pasting
// the export back in restores it exactly. The key ties a design to its code:
// once someone edits the code, the design no longer matches and the code wins.

import type { BladeConfig } from './ASTBuilder.js';
import { withoutAirBlock } from './air/index.js';
import { wholeDesign } from './bladeLooks.js';

const COMMENT = /\/\* KyberStation design ([0-9a-z]+), for pasting back in: (\{.*?\}) \*\/\n?/g;

/** A design can carry a whole picture. */
const MAX_LENGTH = 20_000;

/** The same for code that differs only in spacing and comments. */
function keyOf(code: string): string {
  const bare = code.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').replace(/\s+/g, '').replace(/[,;]+$/, '');
  let hash = 0x811c9dc5;
  for (let i = 0; i < bare.length; i++) hash = Math.imul(hash ^ bare.charCodeAt(i), 0x01000193);
  return (hash >>> 0).toString(36);
}

/** A comment that holds `config`, to go next to the `code` made from it. */
export function designComment(config: BladeConfig, code: string): string | undefined {
  const design = wholeDesign(config);
  // Imported code is its own design, but it only says what one blade does.
  if (design.importedRawCode && !design.otherBlades?.own) return undefined;
  const json = JSON.stringify(design).replace(/\*\//g, '*\\/');
  if (json.length > MAX_LENGTH) return undefined;
  return `/* KyberStation design ${keyOf(code)}, for pasting back in: ${json} */`;
}

export interface SavedDesigns {
  /** The text without its design comments, and without what we add for pictures in the air. */
  code: string;
  /**
   * The design saved with this style code, unless the code was edited since.
   * Ask in file order: presets can share their code and differ in name.
   */
  designFor(styleCode: string): unknown;
}

/** Take the designs out of pasted code. They are untrusted: validate them. */
export function readDesigns(text: string): SavedDesigns {
  const designs = new Map<string, unknown[]>();
  const code = withoutAirBlock(text).replace(COMMENT, (_, key: string, json: string) => {
    try {
      designs.set(key, [...(designs.get(key) ?? []), JSON.parse(json)]);
    } catch {
      // A damaged comment: the code still says most of it.
    }
    return '';
  });
  const designFor = (styleCode: string) => {
    const saved = designs.get(keyOf(styleCode)) ?? [];
    return saved.length > 1 ? saved.shift() : saved[0];
  };
  return { code, designFor };
}
