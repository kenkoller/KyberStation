import Link from 'next/link';
import { LATEST_VERSION, LATEST_CODENAME } from '@/lib/version';

/** One line about the newest release, and the way to all of them. */
export function LandingReleaseStrip() {
  return (
    <section className="border-t border-border-subtle py-4" aria-label="Newest release">
      <p className="mx-auto max-w-6xl px-6 text-[15px] text-text-secondary md:px-8">
        Newest release: {LATEST_VERSION}, {LATEST_CODENAME}.{' '}
        <Link
          href="/changelog"
          className="inline-flex min-h-6 items-center text-accent underline underline-offset-4 phone:min-h-11 transition-colors hover:text-text-primary"
        >
          What’s new
        </Link>
      </p>
    </section>
  );
}
