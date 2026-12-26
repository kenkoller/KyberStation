'use client';

import { useState } from 'react';
import { Randomizer } from '@/components/editor/Randomizer';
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
  const [options, setOptions] = useState(false);
  return (
    <section aria-label="Quick" className={`flex flex-col ${className}`}>
      <DesignSourceBar />
      <BladeBar />
      <div className="flex flex-col gap-4 p-3">
        <div className="flex">
          {!options && (
            <button type="button" onClick={() => surpriseMe()} data-help="surprise" title="Make a new random blade. Undo brings the last one back."
              className="touch-target flex-1 rounded-l-interactive border border-r-0 border-accent-border bg-accent-dim px-4 text-ui-sm font-medium text-accent">
              Surprise Me
            </button>
          )}
          <button type="button" aria-expanded={options} onClick={() => setOptions(!options)} data-help="randomizer" title="Pick a theme, keep parts of this blade, or see six at once"
            className={`touch-target border border-accent-border bg-accent-dim px-3 text-ui-sm text-accent ${options ? 'flex-1 rounded-interactive' : 'rounded-r-interactive'}`}>
            <span className={options ? 'mr-2' : 'sr-only'}>{options ? 'Close the options' : 'Surprise Me options'}</span>
            <span aria-hidden="true">{options ? '▴' : '▾'}</span>
          </button>
        </div>
        {options && <Randomizer />}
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
