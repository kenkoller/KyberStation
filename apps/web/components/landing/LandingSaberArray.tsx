import { encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { LANDING_SABERS } from './landingSabers';
import { LandingSaberRows } from './LandingSaberRows';

/** Runs at build time, so the glyph encoder and preset library stay out of the home page. */
export function LandingSaberArray({ className }: { className?: string }) {
  const hrefs = LANDING_SABERS.map((saber) => `/editor?s=${encodeGlyphFromConfig(saber.config)}`);
  return <LandingSaberRows hrefs={hrefs} className={className} />;
}
