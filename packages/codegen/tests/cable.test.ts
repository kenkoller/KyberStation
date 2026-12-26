// The commands our page needs on the saber. scripts/cable-check runs them;
// this looks after the ways into a config.h.
import { describe, expect, it } from 'vitest';
import { CABLE_PIECE, withCable } from '../src/cable.js';

const CONFIG = '#ifdef CONFIG_TOP\n#endif\n';

describe('withCable', () => {
  it('adds the commands once, behind everything else', () => {
    const file = withCable(CONFIG);
    expect(file.startsWith(CONFIG.trimEnd())).toBe(true);
    expect(file.match(/class KyberCable/g)).toHaveLength(1);
    expect(withCable(file)).toBe(file);
  });

  it('uses only what the builder allows', () => {
    // services/builder/guard.mjs, and the same rules in the browser.
    const added = withCable('');
    expect(added).not.toMatch(/\\|\[\[|__attribute__|#\s*include|\basm\b/);
  });

  it('keeps every #if closed', () => {
    const added = withCable('');
    expect(added.match(/^\s*#\s*if/gm)).toHaveLength(added.match(/^\s*#\s*endif/gm)!.length);
  });

  it('takes pieces a card writes in whole blocks', () => {
    expect(CABLE_PIECE % 512).toBe(0);
  });
});
