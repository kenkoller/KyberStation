'use client';

// "Put it on my saber" on a computer: its parts on the left, the open one on
// the right.

import { useState } from 'react';
import { MainContentABLayout } from '@/components/layout/MainContentABLayout';
import type { SaberId } from '@/lib/saberPaths';
import { useSaberPageStore } from '@/stores/saberPageStore';
import { ExportGuide } from './ExportGuide';
import { OutputColumnA } from './OutputColumnA';
import { OutputColumnB } from './OutputColumnB';
import { OutputPage } from './OutputPage';

export function OutputAB(): JSX.Element {
  const { part, board, opened, open } = useSaberPageStore();
  const [saber, setSaber] = useState<SaberId | null>(null);

  return (
    <MainContentABLayout
      columnA={<OutputColumnA activeStep={part} onSelect={open} />}
      columnB={
        <OutputColumnB activeStep={part}>
          {part === 'start' ? (
            <ExportGuide picked={saber} onPick={setSaber} onOpen={open} />
          ) : (
            <OutputPage key={`${part}-${board}`} tool={part} board={board} onOpen={open} />
          )}
        </OutputColumnB>
      }
      resizeLabel="Width of the list of ways"
      listName="Other ways and tools"
      startOn="settings"
      opens={opened}
    />
  );
}
