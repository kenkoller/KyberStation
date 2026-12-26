'use client';

import { useDeferredValue, useMemo } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { fitsYourSaber, type Fit } from '@/lib/fitsYourSaber';
import { knownSaber, queuedDesigns, softwareBoard } from '@/lib/saberPaths';
import { useWholeDesign } from '@/lib/blades';
import { useChassisPickerStore } from '@/stores/chassisPickerStore';
import { useBuilder } from '@/stores/builderStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import { useUIStore } from '@/stores/uiStore';

const SIGNS: Readonly<Record<Fit['verdict'], { sign: string; color: string }>> = {
  fits: { sign: '✓', color: '--status-ok' },
  partly: { sign: '▲', color: '--status-warn' },
  no: { sign: '✕', color: '--status-error' },
  ask: { sign: '?', color: '--text-secondary' },
};

/** Whether a design fits the saber in use. Without a design, the open one. */
export function useFit(design?: BladeConfig): Fit {
  const open = useWholeDesign();
  // A slider that moves shouldn't wait for this.
  const config = useDeferredValue(design ?? open);
  const saber = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const editMode = useUIStore((s) => s.editMode);
  const { boardId } = useBoardProfile();
  const canBuild = useBuilder(softwareBoard(knownSaber(saber), saber));
  return useMemo(() => {
    const others = design ? undefined : queuedDesigns(saber)?.map((d) => d.config);
    return fitsYourSaber({ config, saber, boardId, others, editMode, canBuild });
  }, [config, design, saber, editMode, boardId, canBuild]);
}

/**
 * "Fits your saber", or what won't work and why. `short` is one line for a
 * status bar; it opens the Hardware page, where the reasons are.
 */
export function FitsYourSaber({ design, short, className = '' }: { design?: BladeConfig; short?: boolean; className?: string }) {
  const { verdict, headline, points, notes } = useFit(design);
  const pickSaber = useChassisPickerStore((s) => s.open);
  const openPage = useUIStore((s) => s.setActiveSection);
  const { sign, color } = SIGNS[verdict];
  const line = (
    <>
      <span aria-hidden="true" style={{ color: `rgb(var(${color}))` }}>{sign}</span> {headline}
    </>
  );
  const says = [...points, ...notes];
  const press = verdict === 'ask' ? 'Say which saber you have, and see whether it can play this design.' : 'Opens the Hardware page, with the settings of your saber.';
  if (short || verdict === 'ask') {
    return (
      <button type="button" onClick={() => (verdict === 'ask' ? pickSaber() : openPage('hardware'))} title={says.join(' ') || press} data-testid="fits-your-saber"
        className={`min-h-[24px] shrink-0 text-left text-ui-sm text-text-secondary hover:text-text-primary ${className}`}>
        {line}
      </button>
    );
  }
  return (
    <div data-testid="fits-your-saber" className={`space-y-1 rounded-panel border border-border-subtle bg-bg-surface p-3 ${className}`}>
      <p className="text-ui-sm font-medium text-text-primary">{line}</p>
      {says.length > 0 && <ul className="space-y-1 text-ui-sm text-text-secondary">{says.map((text) => <li key={text}>{text}</li>)}</ul>}
    </div>
  );
}
