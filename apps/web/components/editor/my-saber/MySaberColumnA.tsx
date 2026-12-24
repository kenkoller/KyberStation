'use client';

// ─── MySaberColumnA — Sidebar A/B v2 Phase 4c ───────────────────────────
//
// Column A: list of saved Saber Profiles per `docs/SIDEBAR_AB_LAYOUT_v2_DESIGN.md`
// §4.7. Each row renders:
//   - A mini blade preview swatch (bottom of card)
//   - The profile name
//   - The chassis type (or "—" if blank)
//   - The LED count (from the active card config's first entry, falling
//     back to the placeholder "?" when no entries have been authored yet)
//
// Sabers are added in Column B, whose form asks for the board and the SD card.
//
// Active row: matches `activeProfileId`. Visual treatment mirrors the
// blade-style / color / ignition-retraction A/B columns:
//   `bg-accent-dim/30 border-l-2 border-accent text-accent`.
//
// Per the Phase 4c prompt: the row preview is a static colored swatch,
// NOT a live <MiniSaber>. Mounting one BladeEngine per row would add
// real CPU cost on every profile list render; the swatch reads as
// "blade with this color" and is essentially free. If a future polish
// pass wants live previews here, swapping the swatch for <MiniSaber
// animated={false}> on hover is the natural extension point.

import { useMemo } from 'react';
import { useSaberProfileStore } from '@/stores/saberProfileStore';
import type { SaberProfile } from '@/stores/saberProfileStore';
import { ALL_SABERS, knownSaber } from '@/lib/saberPaths';
import { playUISound } from '@/lib/uiSounds';
import { OptionList } from '@/components/shared/OptionList';

/** Compact summary of the data Column A needs to render one row. */
interface ProfileRow {
  id: string;
  name: string;
  chassisType: string;
  boardType: string;
  ledCount: number | null;
  bladeColorCss: string;
}

function summariseProfile(profile: SaberProfile): ProfileRow {
  // The "representative" config — the active card config's first entry,
  // or the first card config's first entry, or none. This matches the
  // logic SaberProfileManager uses for its hero blade preview.
  const activeCardConfig =
    profile.cardConfigs.find((c) => c.id === profile.activeCardConfigId) ??
    profile.cardConfigs[0];
  const firstEntry = activeCardConfig?.entries[0];
  const config = firstEntry?.config ?? null;

  const ledCount = config?.ledCount ?? null;
  const baseColor = config?.baseColor ?? null;

  // When a profile has no presets yet, fall back to a neutral chrome
  // tone so the swatch still reads as a "blade slot" without claiming
  // a color the user didn't pick.
  const bladeColorCss = baseColor
    ? `rgb(${baseColor.r | 0}, ${baseColor.g | 0}, ${baseColor.b | 0})`
    : 'rgb(120, 130, 145)';

  return {
    id: profile.id,
    name: profile.name,
    chassisType: modelOf(profile),
    boardType: profile.boardType,
    ledCount,
    bladeColorCss,
  };
}

/** Which saber it is, unless its name says so already. */
function modelOf(profile: SaberProfile): string {
  if (profile.chassisType) return profile.chassisType;
  const saber = knownSaber(profile);
  if (!saber) return 'Which saber is not chosen yet';
  const name = ALL_SABERS.find((s) => s.id === saber)?.name;
  return !name || name === profile.name ? '' : name;
}

/**
 * Mini blade swatch — a static vertical capsule colored with the profile's
 * representative `baseColor`. Sized to match the existing 40×40 thumbnail
 * well used by BladeStyleColumnA so visual rhythm stays consistent.
 *
 * Hidden from the a11y tree (presentational); the row's visible name +
 * chassis carry semantic identity.
 */
function BladeSwatch({ colorCss }: { colorCss: string }): JSX.Element {
  return (
    <div
      className="shrink-0 bg-bg-deep rounded-chrome overflow-hidden border border-border-subtle relative flex items-end justify-center"
      style={{ width: 40, height: 40 }}
      aria-hidden="true"
    >
      <div
        style={{
          width: 6,
          height: 32,
          background: colorCss,
          borderRadius: 3,
          boxShadow: `0 0 6px ${colorCss}, 0 0 12px ${colorCss}`,
          marginBottom: 2,
        }}
      />
    </div>
  );
}

export function MySaberColumnA(): JSX.Element {
  const profiles = useSaberProfileStore((s) => s.profiles);
  const activeProfileId = useSaberProfileStore((s) => s.activeProfileId);
  const switchProfile = useSaberProfileStore((s) => s.switchProfile);

  const rows = useMemo(() => profiles.map(summariseProfile), [profiles]);

  const handleSelect = (id: string): void => {
    if (id === activeProfileId) return;
    playUISound('preset-loaded');
    switchProfile(id);
  };

  return (
    <div className="flex flex-col h-full" data-testid="my-saber-column-a">
        <OptionList
          aria-label="Saber profile"
          aria-activedescendant={
            activeProfileId ? `my-saber-row-${activeProfileId}` : undefined
          }
          className="flex-1 min-h-0 overflow-y-auto"
        >
          {rows.map((row) => {
            const isActive = row.id === activeProfileId;
            return (
              <li
                key={row.id}
                id={`my-saber-row-${row.id}`}
                role="option"
                aria-selected={isActive}
                tabIndex={0}
                onClick={() => handleSelect(row.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelect(row.id);
                  }
                }}
                className={[
                  'flex items-start gap-2.5 px-3 py-2 cursor-pointer outline-none border-l-2 transition-colors',
                  'focus-visible:bg-bg-surface/80',
                  isActive
                    ? 'bg-accent-dim/30 border-accent text-accent'
                    : 'border-transparent text-text-secondary hover:bg-bg-surface/50 hover:text-text-primary',
                ].join(' ')}
              >
                <BladeSwatch colorCss={row.bladeColorCss} />
                <div className="flex-1 min-w-0 pt-0.5">
                  <div
                    className={[
                      'text-ui-sm font-medium truncate',
                      isActive ? 'text-accent' : 'text-text-primary',
                    ].join(' ')}
                  >
                    {row.name}
                  </div>
                  {row.chassisType && <div className="text-ui-xs text-text-muted truncate">{row.chassisType}</div>}
                  <div className="text-ui-xs text-text-muted font-mono tabular-nums truncate">
                    {row.ledCount != null ? `${row.ledCount} LEDs` : 'No presets yet'}
                    {' · '}
                    {row.boardType}
                  </div>
                </div>
              </li>
            );
          })}
        </OptionList>
    </div>
  );
}
