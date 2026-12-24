'use client';

import { StatusBar } from '@/components/layout/StatusBar';
import { SaberListButton } from '@/components/shared/SaberListButton';

/** The bar at the bottom of the phone editor: what to know about the design, and the list for the saber. */
export function MobileStatusBarStrip() {
  return (
    <div className="flex shrink-0 items-center border-b border-border-subtle bg-bg-secondary">
      <div className="min-w-0 flex-1">
        <StatusBar mode="scroll" />
      </div>
      <SaberListButton
        wrapperClassName="shrink-0"
        className="mx-1 inline-flex min-h-8 items-center whitespace-nowrap rounded-interactive border border-border-light px-2 text-ui-sm text-text-primary"
      />
    </div>
  );
}
