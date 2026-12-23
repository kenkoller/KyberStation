'use client';

import { MarqueeCard, MarqueeRow } from '@/components/shared/SaberMarqueeArray';
import { LANDING_SABERS, type LandingSaber } from './landingSabers';

/**
 * Landing-page breadth showcase — dual edge-to-edge marquees showing
 * ~80 distinct saber configurations. All cards are STATIC by default
 * (zero frame cost); hovering a card pauses that row's drift, ignites
 * the blade's live animation, and brightens the accent. Clicking a
 * card deep-links into `/editor?s=<glyph>` so the visitor can jump
 * straight into that saber in the editor.
 *
 * Perf notes:
 *   - Each card lazy-mounts its MiniSaber via IntersectionObserver
 *     so the main thread only pays the engine-warmup cost for cards
 *     that actually scroll into view.
 *   - The links arrive ready-made from the server (LandingSaberArray).
 *     Making one takes the glyph encoder and the whole preset library.
 *   - Presets are ordered via a hue-spread round-robin so cards of
 *     the same color are rarely adjacent — keeps the visual rhythm
 *     varied as the marquee drifts.
 */

const LANDING_HILT_ID = 'graflex';

// Split into halves — NOT parity. zipHueSpread strictly alternates
// canonical / creative, so parity-split would separate them back into
// single-type rows. Half-split keeps the alternation inside each row.
const HALF = Math.floor(LANDING_SABERS.length / 2);
const TOP_ROW = LANDING_SABERS.slice(0, HALF);
const BOTTOM_ROW = LANDING_SABERS.slice(HALF);

// ─── Marquee timing (per-row, slightly de-synced) ──────────────────────────
// Doubled from 140s/170s per Ken's 2026-04-20 feedback — slower drift
// reads as "premium showcase" rather than a ticker, and gives each
// blade long enough in view to appreciate its style.
const TOP_ROW_DURATION_S = 280;
const BOTTOM_ROW_DURATION_S = 340;

interface LandingSaberRowsProps {
  /** The editor link for each of LANDING_SABERS, in the same order. */
  hrefs: string[];
  className?: string;
}

export function LandingSaberRows({ hrefs, className }: LandingSaberRowsProps) {
  return (
    <section
      className={`relative py-16 ${className ?? ''}`}
      aria-labelledby="landing-saber-array-heading"
    >
      <div className="max-w-6xl mx-auto px-6 mb-10 text-center">
        <h2
          id="landing-saber-array-heading"
          className="font-cinematic text-2xl sm:text-3xl md:text-4xl font-bold tracking-[0.08em] text-text-primary mb-2"
        >
          ONE HILT. INFINITE BLADES.
        </h2>
        <p className="dot-matrix" style={{ fontSize: 'clamp(12px, 1.2vw, 14px)' }}>
          HOVER TO IGNITE · CLICK TO OPEN IN EDITOR
        </p>
      </div>

      <LandingMarqueeRow
        presets={TOP_ROW}
        hrefs={hrefs.slice(0, HALF)}
        direction="left"
        durationS={TOP_ROW_DURATION_S}
      />
      <div className="h-6" aria-hidden="true" />
      <LandingMarqueeRow
        presets={BOTTOM_ROW}
        hrefs={hrefs.slice(HALF)}
        direction="right"
        durationS={BOTTOM_ROW_DURATION_S}
      />
    </section>
  );
}

// ─── Marquee row (landing-specific wrapper around shared primitive) ──────
//
// The shared `<MarqueeRow>` takes already-rendered children so each site
// can decide how to render its cards. Landing: each card becomes a
// Next.js Link pointing at `/editor?s=<glyph>`. Gallery: each card
// becomes a button that loads the preset in-place.

// Target frame rate for every on-screen blade in the array. ~30 fps is
// the sweet spot for 20+ concurrent cards: styles like fire / plasma
// still read as lively, and the frame budget stays well under what a
// single editor-grade BladeCanvas consumes. Lower = smoother landing
// scroll at the cost of style liveness; higher = more per-card CPU.
const LANDING_CARD_FPS = 30;

interface LandingMarqueeRowProps {
  presets: LandingSaber[];
  hrefs: string[];
  direction: 'left' | 'right';
  durationS: number;
}

function LandingMarqueeRow({
  presets,
  hrefs,
  direction,
  durationS,
}: LandingMarqueeRowProps) {
  // Duplicate so translateX(-50%) loops seamlessly. Keyed by index in the
  // doubled array so React doesn't reuse engine instances across the seam.
  const doubled = [...presets, ...presets];
  return (
    <MarqueeRow direction={direction} durationS={durationS}>
      {doubled.map((preset, i) => {
        const key = `${preset.label}-${i}`;
        return (
          <MarqueeCard
            key={key}
            cardKey={key}
            preset={{
              label: preset.label,
              subtitle: preset.character,
              config: preset.config,
            }}
            variant={{ kind: 'link', href: hrefs[i % hrefs.length] }}
            ariaLabelPrefix="Open"
            hiltId={LANDING_HILT_ID}
            fps={LANDING_CARD_FPS}
          />
        );
      })}
    </MarqueeRow>
  );
}
