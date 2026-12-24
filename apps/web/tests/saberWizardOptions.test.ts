// @vitest-environment jsdom
// ─── Contract test: SaberWizard options ───
//
// The wizard's first step writes BladeConfig.ledCount and which saber this is.
// This test guards the values behind those choices, so an edit to the LED
// counts doesn't desync from inferBladeInches, and every saber on the list
// is the same one on every page afterwards.

import { beforeEach, describe, it, expect } from 'vitest';
import { BLADE_LENGTH_PRESETS } from '@kyberstation/engine';
import {
  BLADE_LENGTHS,
  VIBES,
  type VibeOption,
} from '@/components/onboarding/SaberWizard';
import { inferBladeInches } from '@/lib/bladeRenderMetrics';
import { readStoredBoardId } from '@/hooks/useBoardProfile';
import { boardClash } from '@/lib/boardMatch';
import { getBoardProfile } from '@/lib/boardProfiles';
import { ALL_SABERS, knownSaber, setUpSaber } from '@/lib/saberPaths';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

describe('SaberWizard BLADE_LENGTHS', () => {
  it('has 6 entries covering 20"–40"', () => {
    expect(BLADE_LENGTHS.map((b) => b.inches)).toEqual([20, 24, 28, 32, 36, 40]);
  });

  it('every entry has a positive ledCount and a vendor-reality caption', () => {
    // Labels were originally bare inches (`20"`, `24"`, ...). The
    // 2026-04-29 hardware audit replaced them with vendor-reality
    // captions (`Shoto / Yoda (20")`, `Combat (24")`, `Standard (36")`)
    // sourced from `lib/bladeLengths.ts::BLADE_LENGTH_CAPTIONS` so the
    // wizard's picker matches what real Neopixel saber vendors sell.
    for (const b of BLADE_LENGTHS) {
      expect(b.ledCount).toBeGreaterThan(0);
      // Caption must contain the bare inches token (e.g. `(36")`) so
      // a screen reader always announces the dimension.
      expect(b.label).toContain(`${b.inches}"`);
    }
  });

  it('labels 36" as the Standard length (de-facto Neopixel standard)', () => {
    const long = BLADE_LENGTHS.find((b) => b.inches === 36);
    expect(long?.label).toBe('Standard (36")');
  });

  it('labels 32" as Medium, not Standard (vendor-reality fix)', () => {
    // Pre-audit, 32" was mislabeled "Standard (32")" while 36" got
    // "Long (36")", which inverted the actual vendor reality.
    const medium = BLADE_LENGTHS.find((b) => b.inches === 32);
    expect(medium?.label).toBe('Medium (32")');
  });

  it('every ledCount reverse-maps to its inches via inferBladeInches', () => {
    // Mirrors the piecewise ladder in lib/bladeRenderMetrics.ts. If the
    // ladder shifts, the wizard would silently mis-render the chosen
    // length on the canvas.
    for (const b of BLADE_LENGTHS) {
      expect(inferBladeInches(b.ledCount)).toBe(b.inches);
    }
  });

  it('agrees with the canonical BLADE_LENGTH_PRESETS in the engine package', () => {
    // Post-lift drift sentinel: the wizard derives BLADE_LENGTHS from
    // `lib/bladeLengths.ts`, which in turn derives from the engine's
    // BLADE_LENGTH_PRESETS. If a future edit ever reintroduces an
    // inline drift here (e.g. flipping 36" back to strict-math 132),
    // this test fails immediately.
    for (const b of BLADE_LENGTHS) {
      const canonical = Object.values(BLADE_LENGTH_PRESETS).find(
        (p) => p.inches === b.inches,
      );
      expect(canonical).toBeDefined();
      expect(canonical?.ledCount).toBe(b.ledCount);
    }
  });
});

describe('the saber picked in the wizard', () => {
  const active = () => useSaberProfileStore.getState().getActiveProfile();
  beforeEach(() => {
    localStorage.clear();
    useSaberProfileStore.setState({ profiles: [], activeProfileId: null });
  });

  it.each(ALL_SABERS.filter((s) => s.id !== 'unsure').map((s) => s.id))('%s is known afterwards, on every page', (id) => {
    setUpSaber(id);
    // Another shop's saber needs its config.h before we know it.
    expect(knownSaber(active())).toBe(id === 'shop-proffieboard' ? null : id);
    expect(getBoardProfile(readStoredBoardId())).toBeTruthy();
    expect(boardClash(active()!.boardType, active()!.hardwareProfileId)).toBeNull();
  });

  it('changes a saber that was set up as another one, board included', () => {
    setUpSaber('89sabers-v3.9');
    setUpSaber('xenopixel');
    expect(knownSaber(active())).toBe('xenopixel');
    expect(readStoredBoardId()).toBe('xenopixel');
    setUpSaber('89sabers-v3.9-bt');
    expect(active()).toMatchObject({ boardType: 'Proffie V3', hardwareProfileId: '89sabers-v3.9-bt' });
    expect(useSaberProfileStore.getState().profiles).toHaveLength(1);
  });

  it('keeps the config.h of the shop, and sets nothing up for "not sure"', () => {
    setUpSaber('unsure');
    expect(active()).toBeNull();
    useSaberProfileStore.getState().assignChassis('custom-paste', 'Mine');
    useSaberProfileStore.getState().updateProfile(active()!.id, { customPasteConfig: '#include "proffieboard_v2_config.h"', boardType: 'Proffie V2' });
    setUpSaber('shop-proffieboard');
    expect(active()).toMatchObject({ boardType: 'Proffie V2', hardwareProfileId: 'custom-paste' });
  });
});

// ─── Wizard VIBES (Step 4) ───────────────────────────────────────────
//
// VIBES drive the final config written by the wizard. Each vibe sets
// ignition/retraction IDs that must exist in the engine registries
// (packages/engine/src/ignition/index.ts IGNITION_REGISTRY /
// RETRACTION_REGISTRY). If a vibe uses a non-existent ID, the engine
// falls back to standard with a console.warn — silently wrong output.

// Canonical engine registry IDs as of 2026-04-29. If the engine adds
// or removes IDs, update this list — a failing test here is the
// intended signal.
const VALID_IGNITION_IDS = [
  'standard', 'scroll', 'center', 'spark', 'wipe', 'stutter',
  'glitch', 'twist', 'swing', 'stab', 'custom-curve', 'crackle',
  'fracture', 'flash-fill', 'pulse-wave', 'drip-up', 'hyperspace',
  'summon', 'seismic',
];

const VALID_RETRACTION_IDS = [
  'standard', 'scroll', 'center', 'fadeout', 'shatter',
  'custom-curve', 'dissolve', 'flickerOut', 'unravel', 'drain',
  'implode', 'evaporate', 'spaghettify',
];

describe('SaberWizard VIBES', () => {
  it('has 4 entries with unique IDs', () => {
    expect(VIBES).toHaveLength(4);
    const ids = VIBES.map((v: VibeOption) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every ignition ID exists in the engine ignition registry', () => {
    for (const v of VIBES) {
      expect(VALID_IGNITION_IDS).toContain(v.ignition);
    }
  });

  it('every retraction ID exists in the engine retraction registry', () => {
    for (const v of VIBES) {
      expect(VALID_RETRACTION_IDS).toContain(v.retraction);
    }
  });

  it('shimmer values are in valid 0-1 range', () => {
    for (const v of VIBES) {
      expect(v.shimmer).toBeGreaterThanOrEqual(0);
      expect(v.shimmer).toBeLessThanOrEqual(1);
    }
  });

  it('timing values are positive integers', () => {
    for (const v of VIBES) {
      expect(v.ignitionMs).toBeGreaterThan(0);
      expect(v.retractionMs).toBeGreaterThan(0);
      expect(Number.isInteger(v.ignitionMs)).toBe(true);
      expect(Number.isInteger(v.retractionMs)).toBe(true);
    }
  });

  it('every vibe has a non-empty label and description', () => {
    for (const v of VIBES) {
      expect(v.label.length).toBeGreaterThan(0);
      expect(v.desc.length).toBeGreaterThan(0);
    }
  });
});

// ─── Wizard defaults ─────────────────────────────────────────────────
//
// The wizard's LED-count fallback and the bladeStore default must agree.
// PR #99 flipped the engine canonical to 36"=144 LEDs, but the wizard
// had a stale 132 fallback that this audit fixed.

describe('SaberWizard defaults', () => {
  it('default LED count for 36" matches the canonical BLADE_LENGTHS entry', () => {
    const thirtysSix = BLADE_LENGTHS.find((b) => b.inches === 36);
    expect(thirtysSix).toBeDefined();
    // The wizard's fallback ledCount (used when currentConfig.ledCount
    // is undefined) must match the canonical 36" entry. This catches
    // the stale-132 drift that existed before the audit fix.
    expect(thirtysSix?.ledCount).toBe(144);
  });
});
