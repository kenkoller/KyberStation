'use client';

import type { BoardId } from '@/lib/zipExporter';
import { CardWriter } from '../CardWriter';
import { CodeOutput } from '../CodeOutput';
import { FlashPanel } from '../FlashPanel';
import { OLEDEditor } from '../OLEDEditor';
import { OLEDPreview } from '../OLEDPreview';
import { CostPage } from './CostPage';
import { ConfigSummary } from './ConfigSummary';
import type { OutputStepId } from './outputCatalog';

/** Everything except the guide, which needs to know who is hosting it. */
export type OutputTool = Exclude<OutputStepId, 'start'>;

/** Open a tool, with the SD card page set to a kind of saber if one is given. */
export type OpenTool = (tool: OutputTool, board?: BoardId) => void;

export function OutputPage({ tool, board, onOpen }: { tool: OutputTool; board?: BoardId; onOpen: OpenTool }) {
  switch (tool) {
    case 'generate-code':
      return <CodeOutput onFiles={() => onOpen('export-card', 'proffie')} />;
    case 'cost':
      return <CostPage />;
    case 'config-summary':
      return <ConfigSummary />;
    case 'preview-oled':
      return (
        <div className="space-y-6">
          <OLEDPreview />
          <OLEDEditor />
        </div>
      );
    case 'export-card':
      return <CardWriter startOn={board} />;
    case 'flash-board':
      return <FlashPanel onOpenCardWriter={() => onOpen('export-card', 'proffie_runtime')} />;
  }
}
