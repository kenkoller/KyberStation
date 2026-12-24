'use client';

// ─── GalleryCard — one library preset in the gallery ──────────────────────
//
// Drawing a blade is costly, so a card shows a plain silhouette until it nears
// the screen, then one still frame. Only the active card (hovered or focused)
// moves: the parent holds one active key, so two never run at once.

import { memo, useRef, type CSSProperties } from 'react';
import type { Preset } from '@kyberstation/presets';
import type { BladeConfig } from '@kyberstation/engine';
import { MiniSaber } from '@/components/shared/MiniSaber';
import { smallSaber } from '@/lib/blade/smallSaber';
import { EraBadge, FactionBadge } from '@/components/shared/StatusSignal';
import { useSeen } from '@/hooks/useSeen';
import { DeliveryBadge } from './DeliveryBadge';
import { OnSaberButton } from '@/components/shared/OnSaberButton';
import { FavoriteButton } from './FavoriteButton';
import { presetContinuity } from './galleryAB.types';
import { useDrawTurn } from './useDrawTurn';
import { onScreen } from '@/lib/ledColor';

interface GalleryCardProps {
  preset: Preset;
  /** Names this card among all on screen; a preset can be on two shelves. */
  cardKey: string;
  active: boolean;
  /** Keep the blade still, for reduced motion. */
  still: boolean;
  onActivate: (key: string) => void;
  onDeactivate: (key: string) => void;
  onOpen: (preset: Preset) => void;
  /** A smaller card, for a shelf. */
  small?: boolean;
}

export const GalleryCard = memo(function GalleryCard({
  preset,
  cardKey,
  active,
  still,
  onActivate,
  onDeactivate,
  onOpen,
  small = false,
}: GalleryCardProps): JSX.Element {
  const cardRef = useRef<HTMLLIElement>(null);
  const { inView } = useSeen(cardRef);
  const mayDraw = useDrawTurn(inView);
  const { bladeLength, hiltLength, bladeThickness } = smallSaber(small ? 216 : 290);

  const { r, g, b } = onScreen(preset.config.baseColor);
  const accentCss = `rgb(${r}, ${g}, ${b})`;
  const continuity = presetContinuity(preset);
  const isLegends = continuity === 'legends';

  // Hover treatment: brighter accent border + outer halo. Inset shadow
  // simulates a 2px border without changing the actual border thickness
  // (which would cause a 1px layout twitch).
  const cardStyle: CSSProperties = {
    // In the grid, cards fill their cell; on a shelf they keep their size.
    width: small ? 180 : '100%',
    minHeight: small ? undefined : 320,
    borderColor: active
      ? `rgba(${r}, ${g}, ${b}, 0.85)`
      : 'var(--border-subtle)',
    transition:
      'border-color 600ms cubic-bezier(0.4, 0, 0.2, 1), box-shadow 600ms cubic-bezier(0.4, 0, 0.2, 1)',
    boxShadow: active
      ? `inset 0 0 0 1px rgba(${r}, ${g}, ${b}, 0.6), 0 0 36px 2px rgba(${r}, ${g}, ${b}, 0.36)`
      : 'none',
  };

  return (
    <li
      ref={cardRef}
      data-preset-id={preset.id}
      data-testid={`gallery-grid-card-${preset.id}`}
      className="relative shrink-0 flex flex-col rounded-lg border bg-bg-card/60 backdrop-blur-sm overflow-hidden cursor-pointer focus-within:ring-2 focus-within:ring-accent"
      style={cardStyle}
      onMouseEnter={() => onActivate(cardKey)}
      onMouseLeave={() => onDeactivate(cardKey)}
    >
      <button
        type="button"
        onClick={() => onOpen(preset)}
        onFocus={() => onActivate(cardKey)}
        onBlur={() => onDeactivate(cardKey)}
        className="absolute inset-0 z-10 cursor-pointer focus:outline-none"
        aria-label={`Open ${preset.name} details`}
      />
      <FavoriteButton preset={preset} className="absolute right-1.5 top-1.5 z-20" />
      <OnSaberButton name={preset.name} config={preset.config as BladeConfig} source={{ type: 'builtin', presetId: preset.id }} className="absolute left-1.5 top-1.5 z-20" />

      {/* Decorative accent halo — purely cosmetic */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse 35% 70% at center, ${accentCss} 0%, transparent 65%)`,
          opacity: active ? 0.22 : 0.1,
          filter: 'blur(24px)',
          transition: 'opacity 600ms cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      />

      {/* Saber region, blade visible at idle */}
      <div
        className="relative flex items-end justify-center w-full pt-5"
        style={{ minHeight: bladeLength + hiltLength }}
      >
        {mayDraw ? (
          <MiniSaber
            config={preset.config as BladeConfig}
            hiltId="graflex"
            orientation="vertical"
            bladeLength={bladeLength}
            bladeThickness={bladeThickness}
            hiltLength={hiltLength}
            controlledIgnited={true}
            animated={inView && active && !still}
            trick
            fps={30}
            ariaLabel={`${preset.name} blade preview`}
          />
        ) : (
          <GridCardPlaceholder accentCss={accentCss} bladeLength={bladeLength} bladeThickness={bladeThickness} hiltLength={hiltLength} />
        )}
      </div>

      {/* Title + subtitle region */}
      <div className="relative text-center pb-3 px-3 pt-2 flex-1 flex flex-col justify-end">
        <div className="font-cinematic text-ui-base font-bold tracking-[0.06em] text-text-primary line-clamp-3 break-words text-balance">
          {preset.name}
        </div>
        <div className="text-ui-xs text-text-muted mt-0.5 line-clamp-2">
          {preset.character}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
          <DeliveryBadge config={preset.config as BladeConfig} />
          <span className="inline-flex gap-1" aria-hidden="true">
            <EraBadge era={preset.era} legends={isLegends} size="sm" />
            <FactionBadge faction={preset.affiliation} size="sm" />
          </span>
        </div>
      </div>
    </li>
  );
});

// Static silhouette shown until IntersectionObserver scrolls the card in.
// Sized roughly the same as the rendered MiniSaber so the visual swap is
// minimal (and certainly does not shift the card layout).
function GridCardPlaceholder({
  accentCss,
  bladeLength,
  bladeThickness,
  hiltLength,
}: {
  accentCss: string;
  bladeLength: number;
  bladeThickness: number;
  hiltLength: number;
}): JSX.Element {
  return (
    <div className="flex flex-col items-center gap-0">
      <div
        aria-hidden="true"
        style={{
          width: bladeThickness,
          height: bladeLength,
          background: accentCss,
          opacity: 0.32,
          borderRadius: `${bladeThickness / 2}px ${bladeThickness / 2}px 0 0`,
          filter: `drop-shadow(0 0 6px ${accentCss}) drop-shadow(0 0 18px ${accentCss})`,
        }}
      />
      <div
        aria-hidden="true"
        style={{
          width: 14,
          height: hiltLength,
          background:
            'linear-gradient(180deg, #3a3a3e 0%, #26262a 60%, #16161a 100%)',
        }}
      />
    </div>
  );
}
