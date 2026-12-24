'use client';

import { useRef } from 'react';
import { OUTPUT_STEPS, type OutputStepId } from './outputCatalog';
import { OptionList } from '@/components/shared/OptionList';

export interface OutputColumnAProps {
  activeStep: OutputStepId;
  onSelect: (stepId: OutputStepId) => void;
}

/** The list of export pages: the recommended way first, then everything else. */
export function OutputColumnA({ activeStep, onSelect }: OutputColumnAProps): JSX.Element {
  const rows = useRef(new Map<OutputStepId, HTMLLIElement>());

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(OUTPUT_STEPS[index].id);
      return;
    }
    const last = OUTPUT_STEPS.length - 1;
    const target = { ArrowDown: Math.min(index + 1, last), ArrowUp: Math.max(index - 1, 0), Home: 0, End: last }[e.key];
    if (target === undefined) return;
    e.preventDefault();
    rows.current.get(OUTPUT_STEPS[target].id)?.focus();
  };

  return (
    <div className="flex flex-col h-full" data-testid="output-column-a">
      <OptionList aria-label="Ways to export" className="flex-1 min-h-0 overflow-y-auto py-1">
        {OUTPUT_STEPS.map((step, index) => {
          const isActive = step.id === activeStep;
          return [
            index === 1 && (
              <li
                key="other"
                role="presentation"
                className="px-3 pt-4 pb-1 mt-2 border-t border-border-subtle text-ui-xs text-text-muted"
              >
                Other ways and tools
              </li>
            ),
            <li
              key={step.id}
              ref={(el) => {
                if (el) rows.current.set(step.id, el);
                else rows.current.delete(step.id);
              }}
              id={`output-step-row-${step.id}`}
              role="option"
              aria-selected={isActive}
              tabIndex={0}
              onClick={() => onSelect(step.id)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={[
                'px-3 py-2 cursor-pointer outline-none border-l-2 transition-colors focus-visible:bg-bg-surface/80',
                isActive ? 'bg-accent-dim/30 border-accent' : 'border-transparent hover:bg-bg-surface/50',
              ].join(' ')}
            >
              <div className={`text-ui-sm font-medium ${isActive ? 'text-accent' : 'text-text-primary'}`}>
                {step.label}
              </div>
              <div className="text-ui-xs text-text-muted">{step.description}</div>
            </li>,
          ];
        })}
      </OptionList>
    </div>
  );
}
