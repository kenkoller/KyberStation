'use client';

import { XENO_FORCE_EFFECTS } from '@kyberstation/boards';

export interface XenoForcePickerProps {
  selectedForce: number;
  onSelectForce: (id: number) => void;
}

function getForceDescription(id: number): string {
  switch (id) {
    case 0: return 'Light that sweeps along the blade';
    case 1: return 'Crackling lightning';
    default: return '';
  }
}

export function XenoForcePicker({ selectedForce, onSelectForce }: XenoForcePickerProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-text-primary">
        Force Effect
      </h3>
      <p className="text-xs text-text-muted">
        What the blade shows when you use the Force effect.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {XENO_FORCE_EFFECTS.map((effect) => {
          const isSelected = selectedForce === effect.id;
          return (
            <button
              key={effect.id}
              type="button"
              onClick={() => onSelectForce(effect.id)}
              aria-pressed={isSelected}
              className={[
                'rounded-lg border p-3 text-left transition-colors',
                isSelected
                  ? 'border-accent bg-accent/10'
                  : 'border-border-subtle hover:border-accent/50',
              ].join(' ')}
            >
              <div className="text-xs font-mono text-text-muted">
                #{effect.id}
              </div>
              <div className="text-sm font-medium text-text-primary">
                {effect.name}
              </div>
              <div className="mt-1 text-xs text-text-muted">
                {getForceDescription(effect.id)}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
