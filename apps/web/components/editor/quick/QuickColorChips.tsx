// ─── The usual saber colors, one press each ───
//
// A press colors the part that is picked (`uiStore.activeColorChannel`). The
// values are the community's usual ones; keep them equal to the presets'.

'use client';

import { useCallback } from 'react';
import { forLeds, onScreen, toCss } from '@/lib/ledColor';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore } from '@/stores/uiStore';

// ─── Canonical color set ───
//
// Film-canonical / hobbyist-standard saber colors. Matches the
// high-traffic entries from `ColorPanel`'s preset library and the
// default `baseColor` seed in `bladeStore` (Obi-Wan ANH blue). Exported
// so downstream consumers (tests, docs, future custom-color popover)
// can reference the same id/name/RGB triples.

export interface QuickColorChip {
  id: string;
  name: string;
  rgb: { r: number; g: number; b: number };
}

/** As they look on a screen; `QUICK_COLORS` has them as LED numbers. */
const AS_SEEN: ReadonlyArray<QuickColorChip> = [
  { id: 'blue',   name: 'Blue',   rgb: { r: 0,   g: 140, b: 255 } },
  { id: 'red',    name: 'Red',    rgb: { r: 255, g: 30,  b: 20  } },
  { id: 'green',  name: 'Green',  rgb: { r: 30,  g: 255, b: 30  } },
  { id: 'yellow', name: 'Yellow', rgb: { r: 255, g: 210, b: 40  } },
  { id: 'purple', name: 'Purple', rgb: { r: 170, g: 60,  b: 240 } },
  { id: 'orange', name: 'Orange', rgb: { r: 255, g: 120, b: 20  } },
  { id: 'white',  name: 'White',  rgb: { r: 240, g: 240, b: 255 } },
  { id: 'cyan',   name: 'Cyan',   rgb: { r: 20,  g: 230, b: 255 } },
];

export const QUICK_COLORS: ReadonlyArray<QuickColorChip> = AS_SEEN.map((c) => ({ ...c, rgb: forLeds(c.rgb) }));

// ─── Channel → label mapping ───
//
// The row's name: "blade color", "clash color" and so on. An unknown channel is
// called the blade's, so the chips remain usable on stale-state reloads.

const CHANNEL_LABELS: Readonly<Record<string, string>> = {
  baseColor: 'blade',
  clashColor: 'clash',
  lockupColor: 'lockup',
  blastColor: 'blast',
};

function channelLabelOf(channel: string): string {
  return CHANNEL_LABELS[channel] ?? 'blade';
}

// ─── Active-match epsilon ───
//
// The chips render the active-color ring when the channel's color is
// "close enough" to the chip's canonical RGB. We accept a small per-
// channel delta (≤5) so that users who slightly tweaked a canonical
// color (via HSL sliders) still see the matching chip highlighted —
// the chip-click is the authoritative equality, but visual match is
// more forgiving.

const EPSILON = 5;

function colorsMatch(
  a: { r: number; g: number; b: number } | undefined,
  b: { r: number; g: number; b: number },
): boolean {
  if (!a) return false;
  [a, b] = [onScreen(a), onScreen(b)];
  return (
    Math.abs(a.r - b.r) <= EPSILON &&
    Math.abs(a.g - b.g) <= EPSILON &&
    Math.abs(a.b - b.b) <= EPSILON
  );
}

const HUES = [[15, 'Red'], [42, 'Orange'], [68, 'Yellow'], [165, 'Green'], [198, 'Cyan'], [252, 'Blue'], [292, 'Purple'], [345, 'Pink'], [361, 'Red']] as const;

/** An LED color in a word, such as "Blue". */
export function colorNameOf(led: { r: number; g: number; b: number }): string {
  const { r, g, b } = onScreen(led);
  const most = Math.max(r, g, b);
  const range = most - Math.min(r, g, b);
  if (most < 12) return 'Black';
  if (range < most * 0.15) return 'White';
  const hue = most === r ? ((g - b) / range + 6) % 6 : most === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return HUES.find(([end]) => hue * 60 < end)![1];
}

// ─── Component ───

/** `custom` adds the button to the Color page. */
export function QuickColorChips({ custom = true }: { custom?: boolean }) {
  const config = useBladeStore((s) => s.config);
  const setColor = useBladeStore((s) => s.setColor);
  const activeChannel = useUIStore((s) => s.activeColorChannel);
  const setActiveSection = useUIStore((s) => s.setActiveSection);

  // Resolve the channel's current color for active-chip highlighting.
  // `config` is typed as BladeConfig in the store; cast through Record
  // to read the dynamic channel key (matches ColorPanel.tsx:277).
  const channelColor = (config as Record<string, unknown>)[activeChannel] as
    | { r: number; g: number; b: number }
    | undefined;

  const channelLabel = channelLabelOf(activeChannel);

  const handleChipClick = useCallback(
    (chip: QuickColorChip) => {
      setColor(activeChannel, chip.rgb);
    },
    [activeChannel, setColor],
  );

  // PR 5b: Custom chip jumps to the deep Color sidebar section. The
  // active channel carries over via uiStore (ColorPanel reads
  // `activeColorChannel` directly), so the user lands on the full picker
  // already focused on whatever they were tweaking.
  const handleCustomClick = useCallback(() => {
    setActiveSection('color');
  }, [setActiveSection]);

  return (
    <div data-testid="quick-color-chips" className="space-y-1.5">
      {/* Channel readout label */}
      <div className="text-ui-xs text-text-muted first-letter:uppercase">
        <span data-testid="channel-readout">{channelLabel}</span> color
      </div>

      {/* Chip row — 8 canonical + 1 Custom */}
      <div className="flex items-center gap-1.5" data-help="quick-color">
        {QUICK_COLORS.map((chip) => {
          const active = colorsMatch(channelColor, chip.rgb);
          return (
            <button
              key={chip.id}
              type="button"
              onClick={() => handleChipClick(chip)}
              aria-label={`Set ${channelLabel} color to ${chip.name}`}
              aria-pressed={active}
              title={chip.name}
              className={`w-6 h-6 rounded-full border transition-colors shrink-0 ${
                active
                  ? 'border-accent ring-2 ring-accent'
                  : 'border-border-subtle hover:border-accent-border'
              }`}
              style={{
                backgroundColor: toCss(chip.rgb),
              }}
            />
          );
        })}

        {custom && (
        <button
          type="button"
          data-testid="quick-color-chip-custom"
          onClick={handleCustomClick}
          aria-label="Open full color editor"
          title="Another color: opens the Color page"
          className="w-6 h-6 rounded-full border border-border-subtle hover:border-accent-border hover:text-accent text-text-muted text-ui-xs font-mono flex items-center justify-center transition-colors shrink-0"
        >
          <span aria-hidden="true">⊕</span>
        </button>
        )}
      </div>
    </div>
  );
}
