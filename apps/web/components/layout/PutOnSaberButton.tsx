'use client';

import { SECTION_HELP } from '@/lib/sectionHelp';
import { openSaberPage } from '@/stores/saberPageStore';
import { useUIStore } from '@/stores/uiStore';

export const TO_MY_SABER = SECTION_HELP.output.label;

/** The one way to the saber, in the same place in both editors. This is the one of Advanced. */
export function PutOnSaberButton({ className = '', short }: { className?: string; /** For the phone, next to the list. */ short?: boolean }) {
  const here = useUIStore((s) => s.activeSection === 'output' && !s.mobileQuick);
  return (
    <button
      type="button"
      data-help="page:output"
      aria-label={TO_MY_SABER}
      aria-current={here ? 'page' : undefined}
      title="Your blade, or the whole list, on your own saber"
      onClick={() => openSaberPage()}
      className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-interactive bg-accent font-semibold text-bg-deep transition-colors hover:bg-accent/90 ${className}`}
    >
      {short ? 'My saber' : (
        <>
          <span className="desktop:hidden [@media(min-width:1120px)]:inline">{TO_MY_SABER}</span>
          <span className="hidden desktop:inline [@media(min-width:1120px)]:hidden">My saber</span>
        </>
      )}
    </button>
  );
}
