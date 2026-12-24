// ─── Style thumbnail registry ────────────────────────────────────────────
//
// Static SVG thumbnails keyed by styleId. Used by MiniGalleryPicker in
// StylePanel. Each SVG gives the style a signature visual shape the eye
// can latch onto before the label registers. Live engine-driven preview
// would be more accurate but too expensive at 30+ cards — the signature
// shapes are deliberately stylized icons, not faithful renders.
//
// Design constraints:
//   - 100×60 px viewBox, drawn into a 100×60 SVG. The picker sets the
//     outer box height; letting the SVG fill its parent keeps the
//     thumbnails crisp at any zoom.
//   - All strokes / fills reference the accent CSS token (rgb(var(--accent)))
//     so the thumbnail follows the theme. Secondary accents fall back to
//     text-primary / text-muted.
//   - Each thumbnail is under 30 lines — these are icons, not
//     illustrations. If a shape needs >30 lines, it's probably trying
//     too hard and the user would be better served by an accurate name.
//   - Opaque fallback: `DEFAULT_STYLE_THUMBNAIL` is a plain horizontal
//     blade line. Any style not explicitly registered here falls back
//     to it in `getStyleThumbnail`.

import type { ReactNode } from 'react';

export interface StyleThumbnailEntry {
  thumbnail: ReactNode;
  label: string;
}

// Common SVG plumbing. `--accent` resolves through globals.css.
const ACCENT = 'rgb(var(--accent))';
const ACCENT_DIM = 'rgb(var(--accent) / 0.4)';
const BLADE_Y = 30;

function Svg({ children }: { children: ReactNode }) {
  // W2 (2026-04-22): dropped the intrinsic width/height attrs so the SVG
  // fills its container via CSS. The thumbnails are blade-shaped (mostly
  // horizontal strokes) and benefit from a much wider aspect ratio when
  // MiniGalleryPicker's `variant="row"` mode hands them a ~100% × 40px
  // slot. `preserveAspectRatio="none"` lets each style's signature
  // stretch across the full card without letterboxing.
  return (
    <svg
      viewBox="0 0 100 60"
      preserveAspectRatio="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      {children}
    </svg>
  );
}

/** Plain horizontal accent-colored line. Fallback for unregistered styles. */
export const DEFAULT_STYLE_THUMBNAIL: StyleThumbnailEntry = {
  label: 'Style',
  thumbnail: (
    <Svg>
      <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" strokeLinecap="round" />
    </Svg>
  ),
};

export const STYLE_THUMBNAILS: Record<string, StyleThumbnailEntry> = {
  stable: {
    label: 'Stable',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" strokeLinecap="round" />
      </Svg>
    ),
  },

  unstable: {
    label: 'Unstable',
    thumbnail: (
      <Svg>
        <path
          d="M8 30 L18 24 L24 34 L32 22 L40 36 L48 26 L56 32 L64 24 L72 34 L80 26 L92 30"
          stroke={ACCENT}
          strokeWidth="3"
          fill="none"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </Svg>
    ),
  },

  fire: {
    label: 'Fire',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="70" y2={BLADE_Y} stroke={ACCENT} strokeWidth="5" strokeLinecap="round" />
        <path d="M70 30 Q78 18 82 14 Q86 22 92 18 Q90 30 86 32 Q80 34 75 34 Z" fill={ACCENT} opacity="0.8" />
        <path d="M74 30 Q78 22 82 22 Q82 28 88 26 Q86 30 82 30 Z" fill={ACCENT} opacity="1" />
      </Svg>
    ),
  },

  rotoscope: {
    label: 'Rotoscope',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="10" strokeLinecap="round" />
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT} strokeWidth="4" strokeLinecap="round" />
        <line x1="12" y1={BLADE_Y} x2="88" y2={BLADE_Y} stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity="0.8" />
      </Svg>
    ),
  },

  pulse: {
    label: 'Pulse',
    thumbnail: (
      <Svg>
        <line
          x1="8"
          y1={BLADE_Y}
          x2="92"
          y2={BLADE_Y}
          stroke={ACCENT}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray="8 6"
        />
      </Svg>
    ),
  },

  gradient: {
    label: 'Gradient',
    thumbnail: (
      <Svg>
        {/* Stacked color stops with hard transitions read as "gradient" at 40×40
            far more reliably than a smooth 3-stop blend, which compresses to an
            indistinct line. Three vertically-stacked bands span hue: warm →
            accent → cool, with light tick marks bridging them. */}
        <rect x="8" y="20" width="84" height="6" fill="rgb(239 68 68)" rx="2" />
        <rect x="8" y="27" width="84" height="6" fill={ACCENT} rx="2" />
        <rect x="8" y="34" width="84" height="6" fill="rgb(59 130 246)" rx="2" />
        <line x1="8" y1="20" x2="92" y2="40" stroke="rgb(255 255 255)" strokeWidth="0.8" opacity="0.35" />
      </Svg>
    ),
  },

  photon: {
    label: 'Photon Blade',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="2" strokeLinecap="round" />
        <circle cx="30" cy={BLADE_Y} r="4" fill={ACCENT} />
        <circle cx="50" cy={BLADE_Y} r="6" fill={ACCENT}>
          <animate attributeName="r" values="5;7;5" dur="1.5s" repeatCount="indefinite" />
        </circle>
        <circle cx="70" cy={BLADE_Y} r="3" fill={ACCENT} opacity="0.8" />
      </Svg>
    ),
  },

  plasma: {
    label: 'Plasma Storm',
    thumbnail: (
      <Svg>
        <path
          d="M8 30 Q18 18, 28 30 T48 30 T68 30 T88 30"
          stroke={ACCENT}
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M8 30 Q18 42, 28 30 T48 30 T68 30 T88 30"
          stroke={ACCENT_DIM}
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      </Svg>
    ),
  },

  crystalShatter: {
    label: 'Crystal Shatter',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="28" y2={BLADE_Y} stroke={ACCENT} strokeWidth="5" strokeLinecap="round" />
        <line x1="34" y1={BLADE_Y} x2="46" y2={BLADE_Y} stroke={ACCENT} strokeWidth="5" strokeLinecap="round" />
        <line x1="52" y1={BLADE_Y} x2="62" y2={BLADE_Y} stroke={ACCENT} strokeWidth="5" strokeLinecap="round" />
        <line x1="68" y1={BLADE_Y} x2="78" y2={BLADE_Y} stroke={ACCENT} strokeWidth="5" strokeLinecap="round" />
        <line x1="84" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT} strokeWidth="5" strokeLinecap="round" />
      </Svg>
    ),
  },

  aurora: {
    label: 'Aurora',
    thumbnail: (
      <Svg>
        <defs>
          <linearGradient id="aurora-thumb" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="rgb(var(--status-cyan, 100 220 200))" />
            <stop offset="50%" stopColor={ACCENT} />
            <stop offset="100%" stopColor="rgb(var(--status-magenta, 220 100 200))" />
          </linearGradient>
        </defs>
        <path
          d="M8 30 Q25 18 50 30 T92 30"
          stroke="url(#aurora-thumb)"
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
        />
      </Svg>
    ),
  },

  cinder: {
    label: 'Cinder',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="4" strokeLinecap="round" />
        <circle cx="20" cy="24" r="1.5" fill={ACCENT} />
        <circle cx="35" cy="36" r="1.2" fill={ACCENT} opacity="0.8" />
        <circle cx="55" cy="22" r="1.8" fill={ACCENT} />
        <circle cx="70" cy="38" r="1.4" fill={ACCENT} opacity="0.7" />
        <circle cx="85" cy="26" r="1" fill={ACCENT} opacity="0.6" />
      </Svg>
    ),
  },

  prism: {
    label: 'Prism',
    thumbnail: (
      <Svg>
        <line x1="8" y1="26" x2="92" y2="26" stroke="rgb(239 68 68)" strokeWidth="3" strokeLinecap="round" />
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke="rgb(34 197 94)" strokeWidth="3" strokeLinecap="round" />
        <line x1="8" y1="34" x2="92" y2="34" stroke="rgb(59 130 246)" strokeWidth="3" strokeLinecap="round" />
      </Svg>
    ),
  },

  gravity: {
    label: 'Gravity',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="70" cy={BLADE_Y} rx="18" ry="6" fill={ACCENT} opacity="0.8" />
        <ellipse cx="80" cy={BLADE_Y} rx="10" ry="4" fill={ACCENT} />
      </Svg>
    ),
  },

  dataStream: {
    label: 'Data Stream',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="2" strokeLinecap="round" />
        <rect x="14" y="26" width="8" height="8" fill={ACCENT} />
        <rect x="34" y="26" width="8" height="8" fill={ACCENT} opacity="0.8" />
        <rect x="54" y="26" width="8" height="8" fill={ACCENT} opacity="0.6" />
        <rect x="74" y="26" width="8" height="8" fill={ACCENT} opacity="0.4" />
      </Svg>
    ),
  },

  ember: {
    label: 'Ember',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="3" strokeLinecap="round" />
        <circle cx="20" cy="20" r="1.5" fill={ACCENT} />
        <circle cx="32" cy="14" r="1" fill={ACCENT} opacity="0.6" />
        <circle cx="50" cy="16" r="1.8" fill={ACCENT} />
        <circle cx="62" cy="10" r="1" fill={ACCENT} opacity="0.5" />
        <circle cx="78" cy="18" r="1.3" fill={ACCENT} opacity="0.8" />
      </Svg>
    ),
  },

  automata: {
    label: 'Automata',
    thumbnail: (
      <Svg>
        <rect x="14" y="26" width="6" height="8" fill={ACCENT} />
        <rect x="26" y="26" width="6" height="8" fill={ACCENT_DIM} />
        <rect x="38" y="26" width="6" height="8" fill={ACCENT} />
        <rect x="50" y="26" width="6" height="8" fill={ACCENT} />
        <rect x="62" y="26" width="6" height="8" fill={ACCENT_DIM} />
        <rect x="74" y="26" width="6" height="8" fill={ACCENT} />
        <rect x="86" y="26" width="6" height="8" fill={ACCENT_DIM} />
      </Svg>
    ),
  },

  helix: {
    label: 'Helix',
    thumbnail: (
      <Svg>
        <path
          d="M8 30 Q25 18 42 30 T76 30 T110 30"
          stroke={ACCENT}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M8 30 Q25 42 42 30 T76 30 T110 30"
          stroke={ACCENT_DIM}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
      </Svg>
    ),
  },

  candle: {
    label: 'Candle',
    thumbnail: (
      <Svg>
        <path
          d="M8 30 L22 28 L26 32 L38 29 L44 31 L58 28 L66 32 L78 29 L92 30"
          stroke={ACCENT}
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    ),
  },

  shatter: {
    label: 'Shatter',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="3" strokeLinecap="round" />
        <circle cx="20" cy={BLADE_Y} r="4" fill={ACCENT} />
        <circle cx="40" cy={BLADE_Y} r="5" fill={ACCENT} opacity="0.85" />
        <circle cx="58" cy={BLADE_Y} r="3" fill={ACCENT} opacity="0.65" />
        <circle cx="76" cy={BLADE_Y} r="6" fill={ACCENT} />
      </Svg>
    ),
  },

  neutron: {
    label: 'Neutron',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="2" strokeLinecap="round" />
        <line x1="50" y1={BLADE_Y} x2="86" y2={BLADE_Y} stroke={ACCENT} strokeWidth="4" strokeLinecap="round" opacity="0.5" />
        <circle cx="86" cy={BLADE_Y} r="5" fill={ACCENT} />
      </Svg>
    ),
  },

  torrent: {
    label: 'Torrent',
    thumbnail: (
      <Svg>
        {/* Three offset wave layers reading as rushing whitewater. Lower band
            heaviest, top band lightest — gives the eye depth + flow. */}
        <path
          d="M8 36 Q20 30 32 36 T56 36 T80 36 T92 36"
          stroke={ACCENT}
          strokeWidth="3.5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M8 30 Q22 24 36 30 T64 30 T92 30"
          stroke={ACCENT_DIM}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M8 24 Q24 20 38 24 T68 24 T92 24"
          stroke={ACCENT}
          strokeWidth="1.5"
          fill="none"
          strokeLinecap="round"
          opacity="0.5"
        />
      </Svg>
    ),
  },

  moire: {
    label: 'Moiré',
    thumbnail: (
      <Svg>
        {/* Two concentric ring sets at slight offset = canonical moiré pattern.
            Open circles (no fill) keep it readable at small sizes. */}
        <circle cx="34" cy={BLADE_Y} r="6" stroke={ACCENT} strokeWidth="1.2" fill="none" />
        <circle cx="34" cy={BLADE_Y} r="11" stroke={ACCENT} strokeWidth="1.2" fill="none" />
        <circle cx="34" cy={BLADE_Y} r="16" stroke={ACCENT} strokeWidth="1.2" fill="none" />
        <circle cx="60" cy={BLADE_Y} r="6" stroke={ACCENT_DIM} strokeWidth="1.2" fill="none" />
        <circle cx="60" cy={BLADE_Y} r="11" stroke={ACCENT_DIM} strokeWidth="1.2" fill="none" />
        <circle cx="60" cy={BLADE_Y} r="16" stroke={ACCENT_DIM} strokeWidth="1.2" fill="none" />
      </Svg>
    ),
  },

  cascade: {
    label: 'Cascade',
    thumbnail: (
      <Svg>
        {/* Stair-step descending ladder — each step half the prior tread length,
            evoking falling water cascade pools. */}
        <line x1="8" y1="18" x2="24" y2="18" stroke={ACCENT} strokeWidth="3" strokeLinecap="round" />
        <line x1="24" y1="18" x2="24" y2="26" stroke={ACCENT_DIM} strokeWidth="2" />
        <line x1="24" y1="26" x2="44" y2="26" stroke={ACCENT} strokeWidth="3" strokeLinecap="round" />
        <line x1="44" y1="26" x2="44" y2="34" stroke={ACCENT_DIM} strokeWidth="2" />
        <line x1="44" y1="34" x2="68" y2="34" stroke={ACCENT} strokeWidth="3" strokeLinecap="round" />
        <line x1="68" y1="34" x2="68" y2="42" stroke={ACCENT_DIM} strokeWidth="2" />
        <line x1="68" y1="42" x2="92" y2="42" stroke={ACCENT} strokeWidth="3" strokeLinecap="round" />
      </Svg>
    ),
  },

  vortex: {
    label: 'Vortex',
    thumbnail: (
      <Svg>
        {/* Inward-spiralling arc constructed from 3 quadratic bezier hops that
            tighten toward the center. Reads as swirl / drain. */}
        <path
          d="M14 30 Q20 12 50 14 Q78 16 78 36 Q78 48 56 46 Q42 44 44 32 Q46 26 54 28"
          stroke={ACCENT}
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="52" cy={BLADE_Y} r="2" fill={ACCENT} />
      </Svg>
    ),
  },

  nebula: {
    label: 'Nebula',
    thumbnail: (
      <Svg>
        {/* Soft cloud blob with overlapping translucent fills to suggest
            volumetric cosmic dust. Bright accent core, dim halo. */}
        <ellipse cx="32" cy="26" rx="18" ry="10" fill={ACCENT_DIM} opacity="0.7" />
        <ellipse cx="58" cy="34" rx="22" ry="12" fill={ACCENT_DIM} opacity="0.6" />
        <ellipse cx="44" cy={BLADE_Y} rx="14" ry="7" fill={ACCENT} opacity="0.85" />
        <circle cx="22" cy="22" r="1" fill={ACCENT} />
        <circle cx="78" cy="38" r="1.2" fill={ACCENT} />
        <circle cx="68" cy="20" r="0.8" fill={ACCENT} opacity="0.7" />
        <circle cx="38" cy="42" r="0.8" fill={ACCENT} opacity="0.6" />
      </Svg>
    ),
  },

  tidal: {
    label: 'Tidal',
    thumbnail: (
      <Svg>
        {/* Two long-period sinusoids in phase, evoking ocean swell rolling
            beneath the blade. Lower amplitude than Plasma to read calmer. */}
        <path
          d="M8 28 Q30 18 50 28 T92 28"
          stroke={ACCENT}
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M8 36 Q30 46 50 36 T92 36"
          stroke={ACCENT_DIM}
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
        />
      </Svg>
    ),
  },

  mirage: {
    label: 'Mirage',
    thumbnail: (
      <Svg>
        {/* Three fading horizontal wavy lines, each with progressive opacity
            falloff — reads as heat-shimmer fading into distance. */}
        <path
          d="M8 22 Q18 19 28 22 T48 22 T68 22 T92 22"
          stroke={ACCENT}
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          opacity="0.95"
        />
        <path
          d="M8 30 Q18 27 28 30 T48 30 T68 30 T92 30"
          stroke={ACCENT}
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M8 38 Q18 35 28 38 T48 38 T68 38 T92 38"
          stroke={ACCENT}
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          opacity="0.25"
        />
      </Svg>
    ),
  },

  painted: {
    label: 'Painted',
    thumbnail: (
      <Svg>
        {/* Wide tapered brush stroke with a lighter dry-brush highlight along
            its top — reads as a single artist's brush mark. */}
        <path
          d="M8 32 Q24 26 50 30 Q72 33 92 28"
          stroke={ACCENT}
          strokeWidth="9"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d="M14 30 Q26 26 48 28 Q70 30 88 26"
          stroke={ACCENT_DIM}
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
          opacity="0.7"
        />
      </Svg>
    ),
  },

  imageScroll: {
    label: 'Image Scroll',
    thumbnail: (
      <Svg>
        {/* Horizontal pixel strip with a highlighted "scrolling marker" frame
            mid-blade — the icon for filmstrip-style image scroll mode. */}
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="3" strokeLinecap="round" />
        <rect x="20" y="22" width="6" height="16" fill={ACCENT_DIM} opacity="0.5" />
        <rect x="30" y="22" width="6" height="16" fill={ACCENT} opacity="0.7" />
        <rect x="40" y="20" width="6" height="20" fill={ACCENT} stroke="rgb(255 255 255)" strokeWidth="0.8" />
        <rect x="50" y="22" width="6" height="16" fill={ACCENT} opacity="0.7" />
        <rect x="60" y="22" width="6" height="16" fill={ACCENT_DIM} opacity="0.5" />
        <rect x="70" y="22" width="6" height="16" fill={ACCENT_DIM} opacity="0.3" />
      </Svg>
    ),
  },

  sithFlicker: {
    label: 'Sith Flicker',
    thumbnail: (
      <Svg>
        {/* Solid blade with periodic dim "dropout" segments — reads as a
            blade flickering off-and-on along its length. The 5 alternating
            full/dim chunks signal "unstable Sith weapon" without literal motion. */}
        <line x1="8"  y1={BLADE_Y} x2="22" y2={BLADE_Y} stroke={ACCENT}     strokeWidth="6" strokeLinecap="round" />
        <line x1="24" y1={BLADE_Y} x2="32" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <line x1="34" y1={BLADE_Y} x2="50" y2={BLADE_Y} stroke={ACCENT}     strokeWidth="6" strokeLinecap="round" />
        <line x1="52" y1={BLADE_Y} x2="58" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <line x1="60" y1={BLADE_Y} x2="76" y2={BLADE_Y} stroke={ACCENT}     strokeWidth="6" strokeLinecap="round" />
        <line x1="78" y1={BLADE_Y} x2="84" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <line x1="86" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT}     strokeWidth="6" strokeLinecap="round" />
      </Svg>
    ),
  },

  bladeCharge: {
    label: 'Blade Charge',
    thumbnail: (
      <Svg>
        {/* Blade widens and brightens toward the tip — a tapered glow gradient.
            Two stacked strokes of increasing width fake the "energy pools to tip"
            read at thumbnail scale. */}
        <line x1="8"  y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="3" strokeLinecap="round" />
        <line x1="40" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT}     strokeWidth="6" strokeLinecap="round" />
        <line x1="65" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke="rgb(255 255 255)" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
      </Svg>
    ),
  },

  tempoLock: {
    label: 'Tempo Lock',
    thumbnail: (
      <Svg>
        {/* Blade with five evenly-spaced beat ticks above it — reads as
            "rhythmic pulse" / metronome. Center sine arc accentuates pulse motion. */}
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" strokeLinecap="round" />
        <path d="M8 20 Q25 12 50 20 T92 20" stroke={ACCENT_DIM} strokeWidth="1.5" fill="none" />
        <circle cx="14" cy="20" r="1.6" fill={ACCENT} />
        <circle cx="33" cy="20" r="1.6" fill={ACCENT} />
        <circle cx="50" cy="20" r="2"   fill={ACCENT} />
        <circle cx="67" cy="20" r="1.6" fill={ACCENT} />
        <circle cx="86" cy="20" r="1.6" fill={ACCENT} />
      </Svg>
    ),
  },

  rollingStar: {
    label: 'Rolling Star',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <circle cx="72" cy={BLADE_Y} r="6" fill={ACCENT} />
      </Svg>
    ),
  },

  fury: {
    label: 'Fury',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <path d={`M8 ${BLADE_Y - 6} L52 ${BLADE_Y - 3} L60 ${BLADE_Y} L52 ${BLADE_Y + 3} L8 ${BLADE_Y + 6} Z`} fill={ACCENT} />
      </Svg>
    ),
  },

  kyberDial: {
    label: 'Kyber Dial',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="50" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" strokeLinecap="round" />
        <line x1="50" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <path d={`M20 ${BLADE_Y - 12} A13 13 0 0 1 20 ${BLADE_Y + 12}`} stroke={ACCENT} strokeWidth="2" fill="none" />
      </Svg>
    ),
  },

  soundMeter: {
    label: 'Sound Meter',
    thumbnail: (
      <Svg>
        {[14, 24, 34, 44, 54, 64, 74, 84].map((x, i) => (
          <line key={x} x1={x} y1={BLADE_Y - 4} x2={x} y2={BLADE_Y + 4} stroke={i < 5 || i === 6 ? ACCENT : ACCENT_DIM} strokeWidth="6" />
        ))}
      </Svg>
    ),
  },

  storm: {
    label: 'Storm',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <path d={`M34 ${BLADE_Y - 9} L46 ${BLADE_Y + 2} L42 ${BLADE_Y - 2} L58 ${BLADE_Y + 9}`} stroke={ACCENT} strokeWidth="2.5" fill="none" />
      </Svg>
    ),
  },

  resonance: {
    label: 'Resonance',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" strokeLinecap="round" />
        {[6, 10, 14].map((r) => (
          <circle key={r} cx="56" cy={BLADE_Y} r={r} stroke={ACCENT_DIM} strokeWidth="1.5" fill="none" />
        ))}
      </Svg>
    ),
  },

  duality: {
    label: 'Duality',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <line x1="8" y1={BLADE_Y} x2="48" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        <circle cx="50" cy={BLADE_Y} r="5" fill={ACCENT} />
      </Svg>
    ),
  },

  hourglass: {
    label: 'Hourglass',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <line x1="8" y1={BLADE_Y} x2="30" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        <line x1="74" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        {[40, 50, 60].map((x) => (
          <circle key={x} cx={x} cy={BLADE_Y} r="2" fill={ACCENT} />
        ))}
      </Svg>
    ),
  },

  highStriker: {
    label: 'High Striker',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <line x1="8" y1={BLADE_Y} x2="66" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        <path d={`M80 ${BLADE_Y - 9} V${BLADE_Y + 9}`} stroke={ACCENT} strokeWidth="3" />
      </Svg>
    ),
  },

  kineticBattery: {
    label: 'Kinetic Battery',
    thumbnail: (
      <Svg>
        {[14, 32, 50, 68, 86].map((x, i) => (
          <line key={x} x1={x - 7} y1={BLADE_Y} x2={x + 7} y2={BLADE_Y} stroke={i < 3 ? ACCENT : ACCENT_DIM} strokeWidth="8" />
        ))}
      </Svg>
    ),
  },

  battleScars: {
    label: 'Battle Scars',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        {[34, 58, 76].map((x) => (
          <circle key={x} cx={x} cy={BLADE_Y} r="5" fill={ACCENT} />
        ))}
      </Svg>
    ),
  },

  meltdown: {
    label: 'Meltdown',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="55" cy={BLADE_Y} rx="24" ry="6" fill={ACCENT} opacity="0.5" />
        <ellipse cx="55" cy={BLADE_Y} rx="10" ry="8" fill={ACCENT} />
      </Svg>
    ),
  },

  zen: {
    label: 'Zen',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <path d={`M8 ${BLADE_Y} Q29 ${BLADE_Y - 14} 50 ${BLADE_Y} T92 ${BLADE_Y}`} stroke={ACCENT} strokeWidth="2.5" fill="none" />
      </Svg>
    ),
  },

  frequency: {
    label: 'Frequency',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <line x1="10" y1={BLADE_Y} x2="14" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        <line x1="20" y1={BLADE_Y} x2="27" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        <line x1="36" y1={BLADE_Y} x2="48" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        <line x1="60" y1={BLADE_Y} x2="82" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
      </Svg>
    ),
  },

  comet: {
    label: 'Comet',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <path d={`M30 ${BLADE_Y} L76 ${BLADE_Y - 5} L76 ${BLADE_Y + 5} Z`} fill={ACCENT} />
        <circle cx="77" cy={BLADE_Y} r="6" fill={ACCENT} />
      </Svg>
    ),
  },

  darksaber: {
    label: 'Darksaber',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <line x1="8" y1={BLADE_Y} x2="14" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        <line x1="86" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
      </Svg>
    ),
  },

  livingDarksaber: {
    label: 'Living Darksaber',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <line x1="8" y1={BLADE_Y} x2="14" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        <line x1="86" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        <path d={`M20 ${BLADE_Y} L34 ${BLADE_Y - 5} L46 ${BLADE_Y + 5} L60 ${BLADE_Y - 5} L80 ${BLADE_Y}`} stroke={ACCENT} strokeWidth="1.5" fill="none" />
      </Svg>
    ),
  },

  dragonsBreath: {
    label: "Dragon's Breath",
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <path d={`M8 ${BLADE_Y + 5} Q24 ${BLADE_Y - 14} 34 ${BLADE_Y} Q46 ${BLADE_Y - 11} 54 ${BLADE_Y} Q64 ${BLADE_Y - 8} 74 ${BLADE_Y + 5} Z`} fill={ACCENT} />
      </Svg>
    ),
  },

  ghost: {
    label: 'Ghost',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" strokeLinecap="round" strokeDasharray="1 9" opacity="0.6" />
      </Svg>
    ),
  },

  lightPainter: {
    label: 'Light Painter',
    thumbnail: (
      <Svg>
        {[12, 31, 50, 69, 88].map((x) => (
          <circle key={x} cx={x} cy={BLADE_Y} r="5" fill={ACCENT} />
        ))}
      </Svg>
    ),
  },

  twoSpells: {
    label: 'Two Spells',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <path d={`M14 ${BLADE_Y} H38 M20 ${BLADE_Y - 9} L32 ${BLADE_Y + 9} M32 ${BLADE_Y - 9} L20 ${BLADE_Y + 9}`} stroke={ACCENT} strokeWidth="2.5" />
        <path d={`M60 ${BLADE_Y + 5} Q66 ${BLADE_Y - 14} 72 ${BLADE_Y - 2} Q80 ${BLADE_Y - 10} 86 ${BLADE_Y + 5} Z`} fill={ACCENT} />
      </Svg>
    ),
  },

  fuelGauge: {
    label: 'Fuel Gauge',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        <line x1="8" y1={BLADE_Y} x2="60" y2={BLADE_Y} stroke={ACCENT} strokeWidth="6" />
        <path d={`M29 ${BLADE_Y - 9} V${BLADE_Y + 9} M50 ${BLADE_Y - 9} V${BLADE_Y + 9} M71 ${BLADE_Y - 9} V${BLADE_Y + 9}`} stroke={ACCENT} strokeWidth="1.5" />
      </Svg>
    ),
  },

  combo: {
    label: 'Combo',
    thumbnail: (
      <Svg>
        {[0.25, 0.4, 0.6, 0.8, 1].map((opacity, i) => (
          <line key={opacity} x1={8 + i * 17} y1={BLADE_Y} x2={24 + i * 17} y2={BLADE_Y} stroke={ACCENT} strokeWidth={4 + i * 2} opacity={opacity} />
        ))}
      </Svg>
    ),
  },

  echo: {
    label: 'Echo',
    thumbnail: (
      <Svg>
        <line x1="8" y1={BLADE_Y} x2="92" y2={BLADE_Y} stroke={ACCENT_DIM} strokeWidth="6" strokeLinecap="round" />
        {[5, 10, 15].map((r) => (
          <circle key={r} cx="50" cy={BLADE_Y} r={r} fill="none" stroke={ACCENT} strokeWidth="2" opacity={1.1 - r / 16} />
        ))}
      </Svg>
    ),
  },

  heartbeat: {
    label: 'Heartbeat',
    thumbnail: (
      <Svg>
        <path
          d={`M8 ${BLADE_Y} H30 L35 ${BLADE_Y - 11} L41 ${BLADE_Y + 8} L46 ${BLADE_Y} H54 L58 ${BLADE_Y - 6} L62 ${BLADE_Y} H92`}
          stroke={ACCENT} strokeWidth="3" fill="none" strokeLinejoin="round"
        />
      </Svg>
    ),
  },
};

/** Resolve a styleId to its thumbnail + label, falling back to the default. */
export function getStyleThumbnail(styleId: string): StyleThumbnailEntry {
  return STYLE_THUMBNAILS[styleId] ?? DEFAULT_STYLE_THUMBNAIL;
}
