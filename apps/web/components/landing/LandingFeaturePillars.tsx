interface PillarProps {
  glyph: string;
  title: string;
  description: string;
}

/**
 * Individual feature pillar card. Glyph + uppercase mono title +
 * relaxed-leading body copy. Top border-accent so the eight cards
 * read as a clear ledger when stacked. Sits inside a responsive grid
 * (1 → 2 → 4 columns by viewport). All-tokenized colors.
 */
function Pillar({ glyph, title, description }: PillarProps) {
  return (
    <div
      className="relative pt-5 pl-5 pr-5 pb-6 border border-border-subtle bg-bg-deep/40 transition-colors hover:border-border-light"
      style={{ borderRadius: 'var(--r-chrome, 2px)' }}
    >
      <div
        className="font-mono text-xl mb-3 leading-none"
        style={{ color: 'rgb(var(--accent))' }}
        aria-hidden="true"
      >
        {glyph}
      </div>
      <h3 className="font-sans text-[13px] tracking-[0.16em] font-semibold uppercase mb-2 text-text-primary">
        {title}
      </h3>
      <p className="font-sans text-[14px] leading-relaxed text-text-secondary">
        {description}
      </p>
    </div>
  );
}

const PILLARS: PillarProps[] = [
  {
    glyph: '◇',
    title: '57 Blade Styles',
    description:
      'Stable, Unstable, Fire, Plasma, Crystal Shatter, Aurora, Helix, Candle, and 49 more. Mix layers, stack effects, make something of your own.',
  },
  {
    glyph: '★',
    title: '450+ Presets',
    description:
      'Every Jedi, Sith, Inquisitor, plus 130+ cross-franchise sabers (LOTR, Marvel, Zelda, Final Fantasy, anime). Drop in, then make it yours.',
  },
  {
    glyph: '⚡',
    title: '50+ Effect Looks',
    description:
      'Clash, Lockup, Blast, Drag, Melt, Lightning, Stab, Force and swings. A clash that cracks the blade, a lockup that builds heat, a swing that leaves an afterimage.',
  },
  {
    glyph: '↯',
    title: '19 × 13 Transitions',
    description:
      'Nineteen ignition animations and thirteen retractions. Mix and match. Or wire dual-mode ignitions that change behavior per saber orientation.',
  },
  {
    glyph: '◈',
    title: 'Routing',
    description:
      'Let a swing, the sound, a tilt, a twist or a clash move a slider while the blade is lit. The saber works it out itself, so the preview and the blade agree.',
  },
  {
    glyph: '∷',
    title: 'ProffieOS Code',
    description:
      'A whole config.h with all your presets, checked by compiling it with the real tools for ProffieOS 7.12. It fits your saber when you pick its chassis, or paste the config.h the shop gave you.',
  },
  {
    glyph: '♪',
    title: 'Sound Font Manager',
    description:
      'Auto-detect Proffie and CFX font folders. Preview SmoothSwing pairs. Map fonts to presets. Reads folders in Chrome and Edge; Brave needs a setting turned on.',
  },
  {
    glyph: '◐',
    title: 'Saber Card Snapshots',
    description:
      'One-click 1200×675 share cards. Five themes (Deep Space, Imperial, Jedi, Light, Pure Black). Four layouts (default, OG, Instagram, Story). Plus animated GIF export.',
  },
];

export function LandingFeaturePillars() {
  return (
    <section
      className="relative border-t border-border-subtle py-16 md:py-24"
      aria-labelledby="features-heading"
    >
      <div className="max-w-6xl mx-auto px-6 md:px-8">
        <header className="mb-12 md:mb-16 text-center">
          <div
            className="font-mono text-xs tracking-widest mb-4 tabular-nums"
            style={{ color: 'rgb(var(--accent))' }}
          >
            FEATURE / LEDGER
          </div>
          <h2
            id="features-heading"
            className="font-sans text-2xl md:text-3xl tracking-[0.08em] font-semibold uppercase text-text-primary"
          >
            What you get
          </h2>
          <p className="mt-4 max-w-xl mx-auto text-text-secondary text-[15px] leading-relaxed">
            No login. No paywall. No server. Your designs stay in your browser unless you export them.
          </p>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
          {PILLARS.map((pillar) => (
            <Pillar key={pillar.title} {...pillar} />
          ))}
        </div>
      </div>
    </section>
  );
}
