'use client';

import type { ComponentProps } from 'react';
import { Popover } from '@/components/shared/Popover';
import { SaberList } from '@/components/shared/SaberList';
import { useSaberList } from '@/lib/saberList';

/** "Saber list: 3", and the list to look at and change. */
export function SaberListButton({ className, wrapperClassName, ...list }: { className: string; wrapperClassName?: string } & ComponentProps<typeof SaberList>) {
  const { entries, saberName } = useSaberList();
  const count = entries.length;
  return (
    <Popover
      label="Presets for your saber"
      help="saber-list"
      title={`The presets for ${saberName ?? 'your saber'}: look at them, take some off, or change their order`}
      width={560}
      className={className}
      wrapperClassName={wrapperClassName}
      button={<>Saber list:<b className="ml-1 font-semibold tabular-nums">{count}</b><span aria-hidden="true" className="ml-1">▾</span></>}
    >
      <SaberList title={`Presets for ${saberName ?? 'your saber'}`} {...list} />
    </Popover>
  );
}
