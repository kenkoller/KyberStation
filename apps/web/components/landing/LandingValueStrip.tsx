import { COUNTS } from '@/lib/marketing/counts';

interface ValueCellProps {
  index: string;
  title: string;
  detail: string;
}

function ValueCell({ index, title, detail }: ValueCellProps) {
  return (
    <div
      className="relative pl-4 lg:pl-0 lg:border-l-0 border-l"
      style={{ borderLeftColor: 'rgb(var(--accent) / 0.25)' }}
    >
      <div
        className="font-mono text-xs tracking-widest mb-4 tabular-nums"
        style={{ color: 'rgb(var(--accent))' }}
      >
        {index}
      </div>
      <h2 className="font-sans text-base tracking-[0.12em] font-semibold text-text-primary mb-3 uppercase">
        {title}
      </h2>
      <p className="font-sans text-[15px] text-text-secondary leading-relaxed">
        {detail}
      </p>
    </div>
  );
}

export function LandingValueStrip() {
  return (
    <section className="relative border-t border-border-subtle py-16 md:py-24">
      <div className="max-w-6xl mx-auto px-6 md:px-8 grid lg:grid-cols-3 gap-10 lg:gap-16">
        <ValueCell
          index="01 / DESIGN"
          title="See it, don't type it"
          detail={`${COUNTS.styles} blade styles, ${COUNTS.ignitions} ignitions, and ${COUNTS.effectLooks} looks for clashes, blasts, lockups and swings. Click the blade to place an effect. Every style exports as ProffieOS code.`}
        />
        <ValueCell
          index="02 / SIMULATE"
          title="Motion, sound and glow"
          detail="Swing, tilt and twist the blade on screen, with the sounds of your own font. The preview runs the code you export. It is close, but a screen never looks quite like a real blade."
        />
        <ValueCell
          index="03 / EXPORT"
          title="Honest about what transfers"
          detail="Pick your saber, and KyberStation tells you what will reach it and what won't, before you export. Presets on the SD card or your own firmware, whichever your saber takes."
        />
      </div>
    </section>
  );
}
