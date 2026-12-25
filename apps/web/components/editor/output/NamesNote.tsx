'use client';
import type { ReactNode } from 'react';
import type { NamedDesign } from '@/lib/saberPaths';

/**
 * Where config.h goes out on its own. It can't bring the recordings along, and
 * naming a folder that never reaches the card makes the saber complain at every
 * preset, so the spoken names are left out there.
 */
export function NamesNote({ list, children }: { list: readonly NamedDesign[]; children?: ReactNode }) {
  if (!list.some((d) => d.spokenName)) return null;
  return (
    <div role="note" className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-sm text-text-primary">
      <span>
        <span aria-hidden="true">⚠</span> The spoken names of your presets are not in this file. They are recordings, and have to go on
        the card together with it. Without them the saber would say “font directory not found” at every preset.
      </span>
      {children}
    </div>
  );
}

export const WITH_NAMES = 'Get the files with the names';
