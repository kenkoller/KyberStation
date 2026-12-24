// The board picker's claims: which boards are in it, which can run routes, and
// that no board says more than we know (docs/HARDWARE_COMPATIBILITY.md).

import { describe, it, expect } from 'vitest';

import {
  BOARD_PROFILES,
  DEFAULT_BOARD_ID,
  getBoardProfile,
  canBoardModulate,
  isParameterModulatableOnBoard,
} from '../../lib/boardProfiles';

const PROFFIE = ['proffie-v3.9', 'proffie-v2.2'];
const OTHERS = ['golden-harvest-v3', 'cfx', 'xenopixel', 'verso'];

describe('BOARD_PROFILES', () => {
  it('has these six boards, each once', () => {
    expect(BOARD_PROFILES.map((b) => b.id).sort()).toEqual([...PROFFIE, ...OTHERS].sort());
  });

  it('starts on the Proffieboard V3.9', () => {
    expect(DEFAULT_BOARD_ID).toBe('proffie-v3.9');
    expect(getBoardProfile(DEFAULT_BOARD_ID)?.status).toBe('full-support');
  });

  it('returns undefined for an unknown board', () => {
    expect(getBoardProfile('not-a-board')).toBeUndefined();
    expect(getBoardProfile('')).toBeUndefined();
  });
});

describe('what the picker says about a board', () => {
  it('gives the flash the chip has: 512 KB on a V3, 256 KB on a V2', () => {
    expect(getBoardProfile('proffie-v3.9')!.flashSize).toBe(512 * 1024);
    expect(getBoardProfile('proffie-v2.2')!.flashSize).toBe(256 * 1024);
  });

  it('gives no numbers for boards whose makers publish none', () => {
    for (const id of OTHERS) {
      expect(getBoardProfile(id)!.flashSize, id).toBeUndefined();
      expect(getBoardProfile(id)!.buttonCount, id).toBeUndefined();
    }
  });

  it('says what has not been tried on a saber', () => {
    for (const id of [...PROFFIE, 'xenopixel']) {
      expect(getBoardProfile(id)!.note, id).toMatch(/not been tried|nobody has tried/);
    }
  });

  it('only calls a board preview-only when we write nothing for it', () => {
    const previewOnly = BOARD_PROFILES.filter((b) => b.status === 'preview-only').map((b) => b.id);
    expect(previewOnly.sort()).toEqual(['cfx', 'golden-harvest-v3', 'verso']);
  });
});

describe('routes', () => {
  // The route cases build for both boards: `routes` and `routes-v2-*` in
  // scripts/compile-check/generate.mjs.
  it.each(PROFFIE)('are on for %s', (id) => {
    expect(canBoardModulate(id)).toBe(true);
    expect(isParameterModulatableOnBoard(id, 'shimmer')).toBe(true);
    expect(isParameterModulatableOnBoard(id, 'baseColor.r')).toBe(true);
  });

  it.each(OTHERS)('are off for %s, which does not run ProffieOS', (id) => {
    expect(canBoardModulate(id)).toBe(false);
    expect(isParameterModulatableOnBoard(id, 'shimmer')).toBe(false);
  });

  it('are off for an unknown board', () => {
    expect(canBoardModulate('not-a-board')).toBe(false);
  });

  it('need a slider that can be live', () => {
    expect(isParameterModulatableOnBoard('proffie-v3.9', 'not.a.param')).toBe(false);
    expect(isParameterModulatableOnBoard('proffie-v3.9', 'ledCount')).toBe(false);
  });
});
