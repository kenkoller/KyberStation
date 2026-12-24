'use client';

import Link from 'next/link';
import { MarqueeCard, MarqueeRow } from '@/components/shared/SaberMarqueeArray';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { LandingBlade } from './landingBlades';

/**
 * Two slow rows of real presets. The first holds our own blades, each showing
 * what it does: someone tilts it, hits it, holds it still. The second holds
 * blades people know. Cards make their saber when they come near the screen
 * and stop working when they leave it.
 */

const HILT = 'graflex';
/** Enough for flames and sparks, with some twenty blades running at once. */
const CARD_FPS = 30;
const OWN_ROW_S = 280;
const KNOWN_ROW_S = 340;

interface LandingSaberRowsProps {
  own: readonly LandingBlade[];
  known: readonly LandingBlade[];
  className?: string;
}

export function LandingSaberRows({ own, known, className }: LandingSaberRowsProps) {
  return (
    <section className={`relative py-16 ${className ?? ''}`} aria-labelledby="landing-saber-array-heading">
      <div className="max-w-6xl mx-auto px-6 mb-10 text-center">
        <h2
          id="landing-saber-array-heading"
          className="font-cinematic text-2xl sm:text-3xl md:text-4xl font-bold tracking-[0.08em] text-text-primary mb-3"
        >
          ONE HILT. INFINITE BLADES.
        </h2>
        <p className="text-[15px] leading-relaxed text-text-secondary max-w-xl mx-auto text-balance">
          Blades that react when you tilt, swing or hit the saber, and the ones you know from the films. Click one to open
          it in the editor.
        </p>
      </div>

      <Row blades={own} direction="left" durationS={OWN_ROW_S} trick />
      <div className="h-6" aria-hidden="true" />
      <Row blades={known} direction="right" durationS={KNOWN_ROW_S} />

      <p className="mt-10 text-center">
        <Link
          href="/editor?tab=gallery"
          className="inline-flex min-h-6 items-center text-[15px] underline underline-offset-4 hover:text-text-primary transition-colors"
          style={{ color: 'rgb(var(--accent))' }}
        >
          See the whole gallery
        </Link>
      </p>
    </section>
  );
}

interface RowProps {
  blades: readonly LandingBlade[];
  direction: 'left' | 'right';
  durationS: number;
  trick?: boolean;
}

function Row({ blades, direction, durationS, trick = false }: RowProps) {
  const still = useReducedMotion();
  // Twice, so the row can go round without a seam. The second time is only for the eye.
  const twice = [...blades, ...blades];
  return (
    <MarqueeRow direction={direction} durationS={durationS}>
      {twice.map((blade, i) => (
        <MarqueeCard
          key={i}
          cardKey={`${blade.id}-${i}`}
          preset={{ label: blade.name, subtitle: blade.about, config: blade.config }}
          variant={{ kind: 'link', href: `/editor?preset=${blade.id}` }}
          hiltId={HILT}
          fps={CARD_FPS}
          still={still}
          trick={trick}
          // Neighbors take turns instead of all being hit at once.
          trickDelayMs={(i % 5) * 700}
          duplicate={i >= blades.length}
        />
      ))}
    </MarqueeRow>
  );
}
