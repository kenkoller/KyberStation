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
//   `bg-accent-dim border-l-2 border-accent text-accent`.
//
// Each row ends in a cross that removes the saber. A list of options may hold
// nothing else to press, so this is a plain list with buttons; Tab still stops
// at the sabers once, and the arrow keys go through them.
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
import { RemoveSaberButton, RemoveSaberQuestion, useRemoveSaber } from '@/components/shared/RemoveSaber';
import { presets } from '@/components/shared/SaberList';
import { useOneStop } from '@/hooks/useOneStop';
import { presetsOn } from '@/lib/removeSaber';
import { toCss } from '@/lib/ledColor';

/** Compact summary of the data Column A needs to render one row. */
interface ProfileRow {
  id: string;
  name: string;
  chassisType: string;
  boardType: string;
  ledCount: number | null;
  presets: number;
  bladeColorCss: string;
  saber: SaberProfile;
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
    ? toCss(baseColor)
    : 'rgb(120, 130, 145)';

  return {
    id: profile.id,
    name: profile.name,
    chassisType: modelOf(profile),
    boardType: profile.boardType,
    ledCount,
    presets: presetsOn(profile),
    bladeColorCss,
    saber: profile,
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
    switchProfile(id);
  };

  const list = useOneStop<HTMLUListElement>('[data-row]', '[aria-current="true"]');
  const remove = useRemoveSaber();

  return (
    <div className="flex flex-col h-full" data-testid="my-saber-column-a">
      <ul ref={list.ref} onKeyDown={list.onKeyDown} aria-label="Your sabers" className="flex-1 min-h-0 overflow-y-auto">
        {rows.map((row) => {
          const isActive = row.id === activeProfileId;
          return (
            <li key={row.id}>
              <div
                className={[
                  'flex items-center border-l-2 pr-1 transition-colors',
                  isActive ? 'bg-accent-dim border-accent' : 'border-transparent hover:bg-bg-surface/50',
                ].join(' ')}
              >
                <button
                  type="button"
                  id={`my-saber-row-${row.id}`}
                  data-row
                  data-help="saber-switch"
                  aria-current={isActive}
                  onClick={() => handleSelect(row.id)}
                  className="flex min-w-0 flex-1 items-start gap-2.5 px-3 py-2 text-left focus-visible:bg-bg-surface/80"
                >
                  <BladeSwatch colorCss={row.bladeColorCss} />
                  <span className="min-w-0 flex-1 pt-0.5">
                    <span
                      className={[
                        'block truncate text-ui-sm font-medium',
                        isActive ? 'text-accent' : 'text-text-primary',
                      ].join(' ')}
                    >
                      {row.name}
                    </span>
                    {row.chassisType && <span className="block truncate text-ui-xs text-text-muted">{row.chassisType}</span>}
                    <span className="block truncate text-ui-xs text-text-muted">
                      {row.presets > 0 ? presets(row.presets) : 'No presets yet'}
                      {row.ledCount != null && ` · ${row.ledCount} LEDs`}
                      {' · '}
                      {row.boardType}
                    </span>
                  </span>
                </button>
                <RemoveSaberButton saber={row.saber} onPress={() => remove.start(row.saber)} />
              </div>
              {remove.asking === row.id && (
                <div className="px-2 py-2">
                  <RemoveSaberQuestion saber={row.saber} onDone={remove.stop} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
