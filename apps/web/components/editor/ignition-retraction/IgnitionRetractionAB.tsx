'use client';

// ─── IgnitionRetractionAB — Phase 3 mounting wrapper ───────────────────
//
// Threads the Ignition / Retraction tab into both Column A (which renders
// the tab buttons) and Column B (which reads it to drive the speed / pace /
// custom-curve UI). Mounted by MainContent inside MainContentABLayout when
// the active section is `ignition-retraction` AND useABLayout is true.

import { MainContentABLayout } from '@/components/layout/MainContentABLayout';
import { IgnitionRetractionColumnA } from './IgnitionRetractionColumnA';
import { IgnitionRetractionColumnB } from './IgnitionRetractionColumnB';
import { useTransitionTab } from './tabState';

export function IgnitionRetractionAB(): JSX.Element {
  const { tab: activeTab, setTab: setActiveTab } = useTransitionTab();

  return (
    <MainContentABLayout
      columnA={<IgnitionRetractionColumnA activeTab={activeTab} onTabChange={setActiveTab} />}
      columnB={<IgnitionRetractionColumnB activeTab={activeTab} />}
      resizeLabel="Animation list width"
      listName="Ignitions and retractions"
      settingsName="Speed and other settings"
      browse
    />
  );
}
