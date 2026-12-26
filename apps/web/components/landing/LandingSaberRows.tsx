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
    <section className={`relative pb-12 pt-6 md:pb-16 ${className ?? ''}`} aria-labelledby="landing-saber-array-heading">
      <h2
        id="landing-saber-array-heading"
        className="mb-4 px-6 text-center font-cinematic text-[13px] font-bold tracking-[0.1em] text-text-primary sm:text-lg md:text-xl"
      >
        ONE HILT. INFINITE BLADES.
      </h2>

      <Row blades={own} direction="left" durationS={OWN_ROW_S} trick />
      {/* One row is enough scrolling on a phone. The upper saber in the title shows the films there. */}
      <div className="pt-6 phone:hidden">
        <Row blades={known} direction="right" durationS={KNOWN_ROW_S} />
      </div>

      <div className="mx-auto mt-8 max-w-xl px-6 text-center text-[15px] leading-relaxed text-text-secondary">
        <p className="text-balance">
          Press one to open it in the editor. Many react when you tilt, swing or hit the saber.
        </p>
        <Link
          href="/gallery"
          className="mt-3 inline-flex min-h-6 items-center text-accent underline underline-offset-4 transition-colors hover:text-text-primary phone:min-h-11"
        >
          See the whole gallery
        </Link>
        <Link href="/m" className="mt-1 hidden min-h-11 items-center text-accent underline underline-offset-4 phone:inline-flex">
          Fill your phone’s screen with one
        </Link>
      </div>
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
