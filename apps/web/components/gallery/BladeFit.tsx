'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { BladeConfig } from '@kyberstation/engine';
import { FitsYourSaber } from '@/components/shared/FitsYourSaber';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { deliveryLabel } from '@/lib/deliveryLabel';
import { troubleWithAll, whyItDoesNotFit, type SaberToFit } from '@/lib/galleryFit';
import { knownSaber, softwareBoard } from '@/lib/saberPaths';
import { useBuilder } from '@/stores/builderStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

const useSavedSaber = () => useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));

const MySaber = createContext<SaberToFit>({ saber: null, boardId: '', canBuild: false });

/** Tells every `FitNote` inside which saber is in use, so that hundreds of cards don't each look it up. */
export function FitForMySaber({ children }: { children: ReactNode }): JSX.Element {
  const kept = useSavedSaber();
  // The page arrives without notes, because the server knows nobody's saber.
  const [arrived, setArrived] = useState(false);
  useEffect(() => setArrived(true), []);
  const saber = arrived ? kept : undefined;
  const { boardId } = useBoardProfile();
  const canBuild = useBuilder(softwareBoard(knownSaber(saber), saber));
  const mine = useMemo(() => ({ saber, boardId, canBuild }), [saber, boardId, canBuild]);
  return <MySaber.Provider value={mine}>{children}</MySaber.Provider>;
}

/** On a card: why this blade would be another one on your saber. Nothing when it fits, or without a saved saber. */
export function FitNote({ config, className = '' }: { config: BladeConfig; className?: string }): JSX.Element | null {
  const mine = useContext(MySaber);
  const why = useMemo(() => whyItDoesNotFit(config, mine), [config, mine]);
  return why === null ? null : <p className={`text-ui-xs text-text-secondary ${className}`} data-testid="fit-note">{why}</p>;
}

/** Above the blades: what stands in the way of all of them on your saber. */
export function SaberTrouble({ className = '' }: { className?: string }): JSX.Element | null {
  const { saber, canBuild } = useContext(MySaber);
  const text = useMemo(() => troubleWithAll({ saber, canBuild }), [saber, canBuild]);
  if (!saber || text === null) return null;
  return (
    <p className={`max-w-prose text-ui-sm text-text-secondary ${className}`} data-testid="saber-trouble">
      <b className="font-medium text-text-primary">About {saber.name}:</b> {text}
    </p>
  );
}

/** In the opened blade: whether it fits your saber. Without a saved saber, what any saber would need for it. */
export function BladeFit({ config }: { config: BladeConfig }): JSX.Element | null {
  const saber = useSavedSaber();
  if (saber && knownSaber(saber)) return <FitsYourSaber design={config} />;
  if (deliveryLabel(config).label === 'SD card') return null;
  return <p className="text-ui-sm text-text-secondary">This one needs new software on your saber. An SD card alone can’t carry it.</p>;
}
