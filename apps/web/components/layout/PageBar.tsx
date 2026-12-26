'use client';

// ─── One row between the blade and the page: which page this is, and what the blade is made of ───

import { DesignStrip } from '@/components/editor/quick/DesignStrip';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { withBasePath } from '@/lib/basePath';
import { SECTION_HELP, XENOPIXEL_ABOUT } from '@/lib/sectionHelp';
import { useUIStore } from '@/stores/uiStore';

/** On a computer. Smaller screens have `SectionHeader` at the top of the page. */
export function PageBar() {
  const section = useUIStore((s) => s.activeSection);
  const isXenopixel = useBoardProfile().boardId === 'xenopixel';
  const { label, about, guide, untried } = SECTION_HELP[section];
  const text = (isXenopixel ? XENOPIXEL_ABOUT[section] : undefined) ?? about;
  return (
    <div className="flex shrink-0 items-stretch [&>:last-child]:min-w-0 [&>:last-child]:flex-1">
      <header className="flex w-[152px] shrink-0 flex-col justify-center border-b border-r border-border-subtle bg-bg-secondary px-3 wide:w-[190px]" title={text}>
        <h2 data-help={`page:${section}`} className="truncate text-ui-sm font-semibold text-text-primary">{label}</h2>
        <p className="flex items-center gap-2 whitespace-nowrap text-ui-xs text-text-secondary">
          <span className="sr-only">{text}</span>
          <a
            href={withBasePath(guide)}
            target="_blank"
            rel="noopener"
            data-help="guide"
            className="inline-flex min-h-6 items-center text-accent underline underline-offset-2 hover:no-underline"
          >
            Guide<span className="sr-only">: {label}, opens in a new tab</span>
          </a>
          {untried && <span title="New, and not tried on a real saber yet.">New, untested</span>}
        </p>
      </header>
      <DesignStrip />
    </div>
  );
}
