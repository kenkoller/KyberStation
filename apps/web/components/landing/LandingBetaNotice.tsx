const REPO_ISSUES_URL = 'https://github.com/kenkoller/KyberStation/issues';
const FLASH_GUIDE_URL =
  'https://github.com/kenkoller/KyberStation/blob/main/docs/FLASH_GUIDE.md';

/**
 * Beta + flash-safety advisory. Amber `--badge-creative` framing
 * (informative, not destructive). Two equal-weight callouts: the
 * project posture (first public release, hobby project, feedback
 * welcome) and the flash safety story (dfu-util preferred, WebUSB
 * experimental, BACK UP YOUR FIRMWARE).
 */
export function LandingBetaNotice() {
  return (
    <section
      className="relative border-t border-border-subtle py-16 md:py-20"
      aria-labelledby="beta-heading"
    >
      <div className="max-w-5xl mx-auto px-6 md:px-8">
        <header className="mb-10 md:mb-12 text-center">
          <div
            className="inline-flex items-center gap-2 font-mono text-xs tracking-widest mb-4 px-3 py-1 tabular-nums"
            style={{
              color: 'rgb(var(--badge-creative))',
              border: '1px solid rgb(var(--badge-creative) / 0.4)',
              borderRadius: 'var(--r-chrome, 2px)',
            }}
          >
            <span aria-hidden="true">▲</span>
            <span>BETA</span>
          </div>
          <h2
            id="beta-heading"
            className="font-sans text-2xl md:text-3xl tracking-[0.08em] font-semibold uppercase text-text-primary"
          >
            Notes for first-time users
          </h2>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6">
          {/* Project posture card */}
          <article
            className="relative pt-6 pl-6 pr-6 pb-7 border bg-bg-deep/40"
            style={{
              borderColor: 'rgb(var(--badge-creative) / 0.35)',
              borderRadius: 'var(--r-chrome, 2px)',
            }}
          >
            <h3 className="font-sans text-[13px] tracking-[0.16em] font-semibold uppercase mb-4 text-text-primary">
              First public release
            </h3>
            <p className="font-sans text-[14px] leading-relaxed text-text-secondary mb-4">
              KyberStation is a hobby project: the first public programming
              project from one developer in the saber community. Expect rough
              edges. Things will break.
            </p>
            <p className="font-sans text-[14px] leading-relaxed text-text-secondary">
              Issues and feedback are welcome on{' '}
              <a
                href={REPO_ISSUES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-dotted underline-offset-2 hover:text-text-primary transition-colors"
                style={{ color: 'rgb(var(--accent))' }}
              >
                GitHub
              </a>
              . Outside pull requests aren&apos;t accepted yet. That may
              change later.
            </p>
          </article>

          {/* Flash safety card */}
          <article
            className="relative pt-6 pl-6 pr-6 pb-7 border bg-bg-deep/40"
            style={{
              borderColor: 'rgb(var(--badge-creative) / 0.35)',
              borderRadius: 'var(--r-chrome, 2px)',
            }}
          >
            <h3 className="font-sans text-[13px] tracking-[0.16em] font-semibold uppercase mb-4 text-text-primary">
              Flashing your saber
            </h3>
            <ul className="space-y-3 text-text-secondary text-[14px] leading-relaxed">
              <li className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="font-mono shrink-0 mt-[2px]"
                  style={{ color: 'rgb(var(--badge-creative))' }}
                >
                  ◆
                </span>
                <span>
                  Recommended path:{' '}
                  <code className="font-mono text-[13px] text-text-primary px-1 bg-bg-card/60 rounded-sm">
                    dfu-util
                  </code>{' '}
                  + arduino-cli. Confirmed on two boards so far, the
                  89sabers V3.9 and V3.9-BT.
                </span>
              </li>
              <li className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="font-mono shrink-0 mt-[2px]"
                  style={{ color: 'rgb(var(--badge-creative))' }}
                >
                  ▲
                </span>
                <span>
                  Web-based flashing is{' '}
                  <strong className="text-text-primary font-semibold">
                    EXPERIMENTAL
                  </strong>
                  : it has a known problem finishing on real boards and hasn&apos;t
                  been confirmed on a saber.
                </span>
              </li>
              <li className="flex gap-2">
                <span
                  aria-hidden="true"
                  className="font-mono shrink-0 mt-[2px]"
                  style={{ color: 'rgb(var(--badge-creative))' }}
                >
                  ✕
                </span>
                <span>
                  <strong className="text-text-primary font-semibold">
                    Always back up your firmware
                  </strong>{' '}
                  before flashing anything new. It is the only sure way back to
                  the software your saber came with.
                </span>
              </li>
            </ul>
            <a
              href={FLASH_GUIDE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex min-h-6 items-center font-mono text-xs tracking-widest hover:text-text-primary transition-colors"
              style={{ color: 'rgb(var(--badge-creative))' }}
            >
              READ THE FLASH GUIDE →
            </a>
          </article>
        </div>

        {/* Hardware Reality callout — full-width below the two cards. The
            in-app deliverability panel says the same thing per-export
            target with per-knob detail; this is the landing-level
            summary so visitors set expectations BEFORE designing. */}
        <article
          className="relative mt-5 md:mt-6 pt-6 pl-6 pr-6 pb-7 border bg-bg-deep/40"
          style={{
            borderColor: 'rgb(var(--badge-creative) / 0.35)',
            borderRadius: 'var(--r-chrome, 2px)',
          }}
        >
          <h3 className="font-sans text-[13px] tracking-[0.16em] font-semibold uppercase mb-4 text-text-primary">
            What reaches your saber
          </h3>
          <p className="font-sans text-[14px] leading-relaxed text-text-secondary mb-4">
            The preview can show more than some sabers can do. Before you
            export, the editor tells you what your saber will get and what
            it won&apos;t. The short version:
          </p>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3 text-text-secondary text-[14px] leading-relaxed">
            <li className="flex gap-2">
              <span aria-hidden="true" className="font-mono shrink-0 mt-[2px]" style={{ color: 'rgb(var(--status-ok))' }}>
                ✓
              </span>
              <span>
                <strong className="text-text-primary font-semibold">Your own firmware on a Proffieboard</strong>: almost everything arrives. Every style exports, a few as close matches. Confirmed on the 89sabers V3.9 and V3.9-BT, one board of each; other boards are untested. The newest features, such as layers, reactions, phases and routing, have not been tried on a saber yet. Back up first.
              </span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="font-mono shrink-0 mt-[2px]" style={{ color: 'rgb(var(--status-ok))' }}>
                ✓
              </span>
              <span>
                <strong className="text-text-primary font-semibold">Presets on the SD card</strong>: names, fonts, tracks and order always arrive. Colors and timing do too, for the simpler styles; how a blade moves and reacts is left out. Confirmed on the 89sabers V3.9-BT.
              </span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="font-mono shrink-0 mt-[2px]" style={{ color: 'rgb(var(--accent-warm))' }}>
                ⚠
              </span>
              <span>
                <strong className="text-text-primary font-semibold">Xenopixel V3</strong>: files for the SD card, with the closest of its 8 light effects and 12 ignition styles. Clash, lockup and blast colors stay as they are on your saber. We haven&apos;t tried the files on a real one.
              </span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="font-mono shrink-0 mt-[2px]" style={{ color: 'rgb(var(--status-info))' }}>
                📋
              </span>
              <span>
                <strong className="text-text-primary font-semibold">CFX and Golden Harvest</strong>: notes only. Nothing we write goes on these boards. Use the ZIP as a guide while you set the saber up in its own app.
              </span>
            </li>
          </ul>
          <p className="font-sans text-[13px] leading-relaxed text-text-muted mt-4">
            Sabers whose firmware saves presets to the SD card load them at startup: put the file on the card, restart, and the presets appear, with no firmware flash. Confirmed on the 89sabers V3.9-BT; other vendors&apos; sabers may work the same way but are untested.
          </p>
        </article>
      </div>
    </section>
  );
}
