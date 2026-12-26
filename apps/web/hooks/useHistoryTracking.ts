/**
 * useHistoryTracking — subscribes to bladeStore config changes and
 * pushes debounced snapshots into historyStore.
 *
 * Debouncing (300 ms) prevents flooding the history stack with every
 * intermediate value while a slider is being dragged.
 *
 * Mount this once inside WorkbenchLayout (or any top-level component that
 * lives for the entire editor session).
 */

import { useEffect, useRef } from 'react';
import { getPresetLoadCount, useBladeStore } from '@/stores/bladeStore';
import { useHistoryStore } from '@/stores/historyStore';
import { isRestoringFromHistory } from '@/stores/historyRestoreFlag';
import { setPendingHistoryFlush, takeStepName } from '@/stores/pendingHistory';
import { ignitionName, retractionName, styleName } from '@/lib/designNames';
import { PARAM_GROUPS, QUICK_ACCESS } from '@/lib/quickSliders';
import { editedBlade } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';

const DEBOUNCE_MS = 300;

/** What the parts of a design are called in the list of steps. */
const LABELS: Record<string, string> = {
  baseColor: 'the blade color',
  clashColor: 'the clash color',
  lockupColor: 'the lockup color',
  blastColor: 'the blast color',
  dragColor: 'the drag color',
  meltColor: 'the melt color',
  lightningColor: 'the lightning color',
  gradientEnd: 'the second color',
  edgeColor: 'the second color',
  ignitionMs: 'the ignition time',
  retractionMs: 'the retraction time',
  ignitionSteps: 'the ignition steps',
  retractionSteps: 'the retraction steps',
  ignitionEasing: 'the ignition pace',
  retractionEasing: 'the retraction pace',
  ignitionCurve: 'the ignition curve',
  retractionCurve: 'the retraction curve',
  matchSound: 'sound matching',
  effectLooks: 'an effect',
  effectLookSettings: 'an effect',
  layers: 'the layers',
  reactions: 'the reactions',
  modulation: 'the live sliders',
  phases: 'the phases',
  phase: 'the phase',
  crystal: 'the crystal',
  otherBlades: 'the other blades',
  litPart: 'the lit part',
  air: 'the words in the air',
  colorPositions: 'the painted colors',
  ledCount: 'the number of LEDs',
  name: 'the name',
};
/** Sliders keep the name they have on the Fine tuning page. */
const SLIDERS = new Map([...QUICK_ACCESS, ...PARAM_GROUPS.flatMap((g) => g.params)].map(({ key, label }) => [key as string, label]));

/** Derive a human-readable label by diffing two configs. */
export function deriveLabel(prev: BladeConfig, next: BladeConfig): string {
  if (editedBlade(prev) !== editedBlade(next)) return editedBlade(next) === 0 ? 'Went to the main blade' : 'Went to another blade';
  if (prev.importedRawCode !== next.importedRawCode && prev.name === next.name) {
    return !next.importedRawCode ? 'Went back to the controls' : 'Changed the code';
  }
  // Style change
  if (prev.style !== next.style) {
    return `Changed style to ${styleName(next.style)}`;
  }
  // Ignition change
  if (prev.ignition !== next.ignition) {
    return `Changed ignition to ${ignitionName(next.ignition)}`;
  }
  // Retraction change
  if (prev.retraction !== next.retraction) {
    return `Changed retraction to ${retractionName(next.retraction)}`;
  }
  const changed = (Object.keys({ ...prev, ...next }) as Array<keyof BladeConfig>).filter((key) => JSON.stringify(prev[key]) !== JSON.stringify(next[key]));
  for (const key of changed) {
    const label = LABELS[key as string] ?? SLIDERS.get(key as string);
    if (label) return `Changed ${label}`;
  }
  return 'Changed the blade';
}

const openedLabel = ({ name }: BladeConfig): string => `Opened ${name || 'a blade'}`;

export function useHistoryTracking() {
  const pushState = useHistoryStore((s) => s.pushState);

  // Track whether we've seeded the initial snapshot
  const seededRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The design as of the last step. */
  const prevConfigRef = useRef<BladeConfig | null>(null);
  const loadsRef = useRef(getPresetLoadCount());
  /** What the waiting step is called, when it is more than one changed field. */
  const stepRef = useRef<{ label: string; opened: boolean } | null>(null);

  useEffect(() => {
    // Undo needs the design the editor opens with, unless it is what it
    // left with, on the way back from another page.
    if (!seededRef.current) {
      const initial = useBladeStore.getState().config;
      const last = useHistoryStore.getState().past.at(-1);
      if (JSON.stringify(last?.snapshot) !== JSON.stringify(initial)) {
        pushState(openedLabel(initial), initial, true);
      }
      prevConfigRef.current = initial;
      seededRef.current = true;
    }

    // Subscribe to config changes on the store directly (avoids re-running
    // this effect on every render while still catching all mutations).
    const unsubscribe = useBladeStore.subscribe((state, prevState) => {
      const next = state.config;
      const prev = prevState.config;

      // Skip if config reference hasn't changed (e.g. topology-only update)
      if (next === prev) return;

      // Skip snapshots applied by undo/redo — otherwise the restored
      // snapshot is re-pushed onto the history stack, which wipes the
      // future stack (breaking redo) and creates a "zombie" past entry
      // that matches the current config (so a second undo appears to
      // do nothing). See P17-001.
      if (isRestoringFromHistory()) {
        prevConfigRef.current = next;
        return;
      }

      const named = takeStepName();
      const loads = getPresetLoadCount();
      if (named) stepRef.current = named;
      else if (loads !== loadsRef.current) stepRef.current = { label: openedLabel(next), opened: true };
      loadsRef.current = loads;

      // Debounce: cancel pending push and restart the timer.
      if (debounceRef.current) clearTimeout(debounceRef.current);

      const commit = () => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        debounceRef.current = null;
        setPendingHistoryFlush(null);
        // Compared with the last step, not with the last bit of a drag.
        const { label, opened } = stepRef.current ?? { label: deriveLabel(prevConfigRef.current ?? next, next), opened: false };
        stepRef.current = null;
        prevConfigRef.current = next;
        pushState(label, next, opened);
      };
      debounceRef.current = setTimeout(commit, DEBOUNCE_MS);
      setPendingHistoryFlush(commit);
    });

    return () => {
      unsubscribe();
      setPendingHistoryFlush(null);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [pushState]);
}
