import { KNOWN_ROW, OWN_ROW } from './landingBlades';
import { LandingSaberRows } from './LandingSaberRows';

/** Runs at build time, so the preset library stays out of what the home page downloads. */
export function LandingSaberArray({ className }: { className?: string }) {
  return <LandingSaberRows own={OWN_ROW} known={KNOWN_ROW} className={className} />;
}
