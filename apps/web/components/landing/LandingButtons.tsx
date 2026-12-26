import Link from 'next/link';

const BUTTON =
  'inline-flex min-h-12 flex-1 items-center justify-center whitespace-nowrap rounded-interactive px-4 text-[15px] font-semibold transition-colors sm:min-w-[210px] sm:flex-none sm:px-8 sm:text-base';

/** The two ways in: to a blade, or to the saber somebody already has. */
export function LandingButtons() {
  return (
    <div className="flex w-full justify-center gap-3 sm:gap-4">
      <Link href="/editor" className={`${BUTTON} bg-accent text-bg-deep hover:bg-accent/90`}>
        Design a blade
      </Link>
      <Link
        href="/editor?wizard=1"
        className={`${BUTTON} border border-border-light text-text-primary hover:bg-bg-surface`}
      >
        Set up my saber
      </Link>
    </div>
  );
}
