'use client';

import { useState } from 'react';
import type { SaberId } from '@/lib/saberPaths';
import type { BoardId } from '@/lib/zipExporter';
import { useWebusbStore } from '@/stores/webusbStore';
import { ExportGuide } from './ExportGuide';
import { OutputPage, type OutputTool } from './OutputPage';

/** The guide and the tools it opens, one at a time, for places without a page list. */
export function ExportFlow({ onLeave }: { onLeave?: () => void }) {
  const [saber, setSaber] = useState<SaberId | null>(null);
  const [page, setPage] = useState<{ tool: OutputTool; board?: BoardId } | null>(null);
  const installing = useWebusbStore((s) => s.status === 'flashing' || s.status === 'verifying');
  const open = (tool: OutputTool, board?: BoardId) => setPage({ tool, board });

  if (!page) return <ExportGuide picked={saber} onPick={setSaber} onOpen={open} onLeave={onLeave} />;
  return (
    <div>
      <button
        type="button"
        onClick={() => setPage(null)}
        disabled={installing}
        className="min-h-11 mb-2 inline-flex items-center text-ui-base text-accent underline disabled:opacity-50"
      >
        ← Back to the steps
      </button>
      <OutputPage key={`${page.tool}-${page.board}`} tool={page.tool} board={page.board} onOpen={open} />
    </div>
  );
}
