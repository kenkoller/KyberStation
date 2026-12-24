'use client';

// ─── IgnitionRetractionAB — Phase 3 mounting wrapper ───────────────────
//
// Owns the local Ignition / Retraction tab state and threads it into
// both Column A (which renders the tab buttons) and Column B (which
// reads it to drive the speed / easing / custom-curve UI). Mounted by
// MainContent inside MainContentABLayout when the active sidebar
// section is `ignition-retraction` AND useABLayout is true.

import { useState } from 'react';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { MainContentABLayout } from '@/components/layout/MainContentABLayout';
import { IgnitionRetractionColumnA } from './IgnitionRetractionColumnA';
import { IgnitionRetractionColumnB } from './IgnitionRetractionColumnB';
import {
  DEFAULT_IGNITION_RETRACTION_TAB,
  type IgnitionRetractionTab,
} from './tabState';

export function IgnitionRetractionAB(): JSX.Element {
  const [activeTab, setActiveTab] = useState<IgnitionRetractionTab>(
    DEFAULT_IGNITION_RETRACTION_TAB,
  );

  const { isMobile } = useBreakpoint();
  const list = <IgnitionRetractionColumnA activeTab={activeTab} onTabChange={setActiveTab} />;

  return (
    <MainContentABLayout
      // A short list on a phone leaves room for the timeline under it.
      columnA={isMobile ? <div className="h-44">{list}</div> : list}
      columnB={<IgnitionRetractionColumnB activeTab={activeTab} />}
      resizeLabel="Animation list width"
    />
  );
}
