'use client';

// ─── MySaberAB — Sidebar A/B v2 Phase 4c ────────────────────────────────
//
// Wrapper that mounts a list-of-profiles in Column A and the selected
// profile's character-sheet hero in Column B, replacing the legacy
// single-panel `MySaberPanel` when `useABLayout` is on AND the active
// section is `my-saber`.
//
// Column A lists the sabers. Column B is the whole `SaberProfileManager`, which
// also has the only button that adds one.
//
// State source of truth: `useSaberProfileStore` provides the profile
// list and the active profile id. Column A reads + writes via
// switchProfile / createProfile. Column B reads the same store in
// `SaberProfileManager` as it always has — flipping `activeProfileId`
// from Column A automatically rerenders the character sheet in B.

import { MainContentABLayout } from '@/components/layout/MainContentABLayout';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { MySaberColumnA } from './MySaberColumnA';
import { MySaberColumnB } from './MySaberColumnB';

export function MySaberAB(): JSX.Element {
  // Without sabers there is nothing to list, only one thing to do.
  const hasSabers = useSaberProfileStore((s) => s.profiles.length > 0);
  return (
    <MainContentABLayout
      columnA={hasSabers ? <MySaberColumnA /> : null}
      columnB={<MySaberColumnB />}
      resizeLabel="Width of the list"
      listName="Sabers"
      startOn="settings"
    />
  );
}
