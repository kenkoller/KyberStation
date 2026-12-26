'use client';

// ─── CombatEffectsAB — Phase 4 mounting wrapper ────────────────────────
//
// Threads the selected row into both Column A (which renders the list) and
// Column B (which reads it to drive the deep-editor view). Mounted by MainContent
// inside MainContentABLayout when the active sidebar section is
// `combat-effects` AND useABLayout is true.
//
// The selection lives in uiStore, so the effect comparison can open an effect
// here. It is NOT persisted: it's a transient "where am I looking right now"
// filter, not a config value.
//
// The `triggerEffect` / `releaseEffect` props are forwarded from
// WorkbenchLayout's `useBladeEngine()` instance via MainContent —
// Column B uses them for the per-effect Trigger button. Calling
// `useBladeEngine()` here directly would spawn a second engine
// (its `useRef` initializes a new BladeEngine per call) and double-tick.

import { useUIStore } from '@/stores/uiStore';
import { MainContentABLayout } from '@/components/layout/MainContentABLayout';
import { CombatEffectsColumnA } from './CombatEffectsColumnA';
import { CombatEffectsColumnB } from './CombatEffectsColumnB';
import type { CombatEffectRowId } from './effectCatalog';

export interface CombatEffectsABProps {
  triggerEffect?: (type: string) => void;
  releaseEffect?: (type: string) => void;
}

export function CombatEffectsAB({
  triggerEffect,
  releaseEffect,
}: CombatEffectsABProps): JSX.Element {
  const selectedId = useUIStore((s) => s.combatEffect) as CombatEffectRowId;
  const setSelectedId = useUIStore((s) => s.setCombatEffect);

  return (
    <MainContentABLayout
      columnA={
        <CombatEffectsColumnA selectedId={selectedId} onSelect={setSelectedId} />
      }
      columnB={
        <CombatEffectsColumnB
          selectedId={selectedId}
          triggerEffect={triggerEffect}
          releaseEffect={releaseEffect}
        />
      }
      resizeLabel="Effect list width"
      listName="Effects"
      opens={selectedId}
      browse
    />
  );
}
