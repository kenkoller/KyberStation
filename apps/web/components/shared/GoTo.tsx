'use client';

import type { ReactNode } from 'react';
import { SECTION_HELP } from '@/lib/sectionHelp';
import { useUIStore, type SectionId } from '@/stores/uiStore';

/** A link inside a sentence to another page of the Advanced editor. */
export function GoTo({ section, children }: { section: SectionId; children?: ReactNode }) {
  const setActiveSection = useUIStore((s) => s.setActiveSection);
  return (
    <button
      type="button"
      onClick={() => setActiveSection(section)}
      data-help={`page:${section}`}
      className="relative inline text-accent underline underline-offset-2 after:absolute after:-inset-y-1 after:inset-x-0 hover:no-underline"
    >
      {children ?? SECTION_HELP[section].label}
    </button>
  );
}
