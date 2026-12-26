'use client';

import { withBasePath } from '@/lib/basePath';
import { SECTION_HELP, XENOPIXEL_ABOUT } from '@/lib/sectionHelp';
import type { SectionId } from '@/stores/uiStore';

/** The top of every page of Advanced on a phone or tablet: its name, what it is for, and where the guide explains it. */
export function SectionHeader({ section, isXenopixel }: { section: SectionId; isXenopixel: boolean }) {
  const { label, about, guide, untried } = SECTION_HELP[section];
  const own = isXenopixel ? XENOPIXEL_ABOUT[section] : undefined;
  return (
    <header className="flex shrink-0 flex-wrap items-baseline justify-between gap-x-3 border-b border-border-subtle bg-bg-deep/50 px-4 py-1.5">
      <h2 data-help={`page:${section}`} className="shrink-0 text-ui-sm font-semibold text-text-primary">{label}</h2>
      {/* Read once, on the list. The settings of a phone need the room. */}
      <p className="group-has-[[data-showing=settings]]/page:hidden order-last w-full min-w-0 text-ui-xs text-text-secondary md:order-none md:w-auto md:flex-1">
        {own ?? about}
        {untried && ' New, and not tried on a real saber yet.'}
      </p>
      <a
        href={withBasePath(guide)}
        target="_blank"
        rel="noopener"
        data-help="guide"
        className="inline-flex min-h-6 shrink-0 items-center text-ui-xs text-accent underline underline-offset-2 hover:no-underline"
      >
        Guide<span className="sr-only">: {label}, opens in a new tab</span>
      </a>
    </header>
  );
}
