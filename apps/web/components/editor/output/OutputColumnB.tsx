'use client';

import type { ReactNode } from 'react';
import { OUTPUT_STEPS, type OutputStepId } from './outputCatalog';

export interface OutputColumnBProps {
  activeStep: OutputStepId;
  children: ReactNode;
}

/** The open page, under a header that says which one it is. */
export function OutputColumnB({ activeStep, children }: OutputColumnBProps): JSX.Element {
  const step = OUTPUT_STEPS.find((s) => s.id === activeStep) ?? OUTPUT_STEPS[0];
  return (
    <div className="flex flex-col h-full" data-testid="output-column-b">
      <header
        className="px-4 py-2 border-b border-border-subtle bg-bg-deep/50 shrink-0 flex items-baseline gap-3"
        data-testid="output-column-b-header"
      >
        <h3 className="text-ui-base font-semibold text-text-primary shrink-0">{step.label}</h3>
        <span className="text-ui-xs text-text-muted truncate">{step.description}</span>
      </header>
      <div className="flex-1 min-h-0 overflow-y-auto p-3" data-testid="output-column-b-body">
        {children}
      </div>
    </div>
  );
}
