'use client';
import { useMemo } from 'react';
import { OLEDPreview } from './OLEDPreview';
import { SaberList } from '@/components/shared/SaberList';
import { CostPage } from './output/CostPage';
import { ConfigSummary } from './output/ConfigSummary';
import { ExportFlow } from './output/ExportFlow';
// SaberProfileManager moved to MySaberPanel under SETUP/My Saber as part of
// the 2026-04-27 sidebar IA reorganization (docs/SIDEBAR_IA_AUDIT_2026-04-27.md §7).
import { ReorderableSections, type SectionDef } from '@/components/shared/ReorderableSections';

export function OutputPanel() {
  const sections: SectionDef[] = useMemo(() => [
    {
      id: 'preset-list',
      title: 'Presets for your saber',
      children: <SaberList />,
    },
    {
      id: 'cost',
      title: 'What it costs',
      defaultOpen: false,
      children: <CostPage />,
    },
    {
      id: 'config-summary',
      title: 'Check the design',
      children: <ConfigSummary />,
    },
    {
      id: 'oled-preview',
      title: 'Small screen',
      defaultOpen: false,
      children: <OLEDPreview />,
    },
  ], []);

  return (
    <div className="space-y-6">
      <ExportFlow />
      <ReorderableSections tab="output" sections={sections} />
    </div>
  );
}
