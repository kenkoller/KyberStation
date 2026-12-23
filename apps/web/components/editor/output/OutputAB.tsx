'use client';

// The Output section on a computer: pages on the left, the open one on the
// right. Which page is open and which saber was picked last until you leave.

import { useState } from 'react';
import { MainContentABLayout } from '@/components/layout/MainContentABLayout';
import type { SaberId } from '@/lib/saberPaths';
import type { BoardId } from '@/lib/zipExporter';
import { ExportGuide } from './ExportGuide';
import { OutputColumnA } from './OutputColumnA';
import { OutputColumnB } from './OutputColumnB';
import { DEFAULT_OUTPUT_STEP, type OutputStepId } from './outputCatalog';
import { OutputPage } from './OutputPage';

export function OutputAB(): JSX.Element {
  const [page, setPage] = useState<{ id: OutputStepId; board?: BoardId }>({ id: DEFAULT_OUTPUT_STEP });
  const [saber, setSaber] = useState<SaberId | null>(null);
  const open = (id: OutputStepId, board?: BoardId) => setPage({ id, board });

  return (
    <MainContentABLayout
      columnA={<OutputColumnA activeStep={page.id} onSelect={open} />}
      columnB={
        <OutputColumnB activeStep={page.id}>
          {page.id === 'start' ? (
            <ExportGuide picked={saber} onPick={setSaber} onOpen={open} />
          ) : (
            <OutputPage tool={page.id} board={page.board} onOpen={open} />
          )}
        </OutputColumnB>
      }
      resizeLabel="Export list width"
    />
  );
}
