import { COUNTS } from '@/lib/marketing/counts';
import { FeatureIcon, type FeatureIconName } from '@/components/marketing/FeatureIcon';

interface PillarProps {
  icon: FeatureIconName;
  title: string;
  description: string;
}

/**
 * Individual feature pillar card. Icon + uppercase mono title +
 * relaxed-leading body copy. Top border-accent so the eight cards
 * read as a clear ledger when stacked. Sits inside a responsive grid
 * (1 → 2 → 4 columns by viewport). All-tokenized colors.
 */
function Pillar({ icon, title, description }: PillarProps) {
  return (
    <div
      className="relative pt-5 pl-5 pr-5 pb-6 border border-border-subtle bg-bg-deep/40 transition-colors hover:border-border-light"
      style={{ borderRadius: 'var(--r-chrome, 2px)' }}
    >
      <FeatureIcon name={icon} className="mb-3 h-7 w-7 text-accent" />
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
    icon: 'blade',
    title: `${COUNTS.styles} Blade Styles`,
    description:
      `Stable, Unstable, Fire, Plasma, Crystal Shatter, Aurora, Helix, Candle, and ${COUNTS.styles - 8} more. Mix layers, stack effects, make something of your own.`,
  },
  {
    icon: 'presets',
    title: 'Ready-made Blades',
    description:
      'Blades from Star Wars, from other worlds (LOTR, Marvel, Zelda, Final Fantasy, anime, myths), and our own ideas. Pick one, then make it yours.',
  },
  {
    icon: 'effects',
    title: `${COUNTS.effectLooks} Effect Looks`,
    description:
      'Clash, Lockup, Blast, Drag, Melt, Lightning, Stab, Force and swings. A clash that cracks the blade, a lockup that builds heat, a swing that leaves an afterimage.',
  },
  {
    icon: 'ignition',
    title: 'Ignitions',
    description:
      `${COUNTS.ignitions} ways to turn the blade on and ${COUNTS.retractions} to turn it off, or build your own. It can use another one when the saber points up.`,
  },
  {
    icon: 'routing',
    title: 'Routing',
    description:
      'Let a swing, the sound, a tilt, a twist or a clash move a slider while the blade is lit. The saber works it out itself, with new software on a Proffieboard.',
  },
  {
    icon: 'code',
    title: 'ProffieOS Code',
    description:
      'A whole config.h with all your presets, checked by compiling it with the real tools for ProffieOS 7.12. It fits your saber when you pick its chassis, or paste the config.h the shop gave you.',
  },
  {
    icon: 'sound',
    title: 'Sound Font Manager',
    description:
      'Recognizes Proffie and CFX font folders. Plays the swing sounds. Gives each preset its font. Reads folders in Chrome and Edge; Brave needs a setting turned on.',
  },
  {
    icon: 'picture',
    title: 'Links and Pictures',
    description:
      'Share a blade as a link that holds the whole design. Or as a picture or an animated GIF: that part is still rough, and you turn it on in the settings.',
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
        <p className="mx-auto mt-6 max-w-2xl text-balance text-center text-[14px] leading-relaxed text-text-secondary">
          Routing, the newer looks and ignitions, and the ones you build have been checked on a computer, but not tried
          on a saber yet.
        </p>
      </div>
    </section>
  );
}
