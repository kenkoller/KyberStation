'use client';

import { BladeBar } from '@/components/editor/composition/BladeBar';
import { DesignSourceBar } from '@/components/editor/live-code/DesignSourceBar';
import { QuickSliders } from '@/components/editor/tuning/QuickSliders';
import { surpriseMe } from '@/lib/surprise';
import { useBladeStore } from '@/stores/bladeStore';
import { QuickColorChips } from './QuickColorChips';
import { QuickIgnitionPicker } from './QuickIgnitionPicker';
import { QuickRetractionPicker } from './QuickRetractionPicker';

/** The Quick tab of the phone: what the strip below the blade has on a computer, on one page. */
export function QuickPanel({ className = '' }: { className?: string }) {
  const driven = useBladeStore((s) => Boolean(s.config.importedRawCode));
  return (
    <section aria-label="Quick" className={`flex flex-col ${className}`}>
      <DesignSourceBar />
      <BladeBar />
      <div className="flex flex-col gap-4 p-3">
        <div className="flex gap-2">
          <button type="button" onClick={() => surpriseMe()} data-help="surprise" title="Make a new random blade. Undo brings the last one back."
            className="touch-target flex-1 rounded-interactive border border-accent-border bg-accent-dim px-4 text-ui-sm font-medium text-accent">
            Surprise Me
          </button>
        </div>
        {/* While code drives the blade none of these would do anything; the bar above says what to do. */}
        {!driven && (
          <>
            <QuickColorChips />
            <QuickIgnitionPicker />
            <QuickRetractionPicker />
            <QuickSliders />
          </>
        )}
      </div>
    </section>
  );
}
