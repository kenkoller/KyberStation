'use client';

import { XENO_BLASTER_EFFECTS } from '@kyberstation/boards';

export interface XenoBlasterPickerProps {
  selectedBlaster: number;
  onSelectBlaster: (id: number) => void;
}

function getBlasterDescription(id: number): string {
  switch (id) {
    case 0: return 'A plain flash';
    case 1: return 'Many quick sparks';
    case 2: return 'One wide flash';
    default: return '';
  }
}

export function XenoBlasterPicker({ selectedBlaster, onSelectBlaster }: XenoBlasterPickerProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-text-primary">
        Blaster Effect
      </h3>
      <p className="text-xs text-text-muted">
        What the blade shows when you block a shot.
      </p>
      <div className="grid grid-cols-3 gap-2">
        {XENO_BLASTER_EFFECTS.map((effect) => {
          const isSelected = selectedBlaster === effect.id;
          return (
            <button
              key={effect.id}
              type="button"
              onClick={() => onSelectBlaster(effect.id)}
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
                {getBlasterDescription(effect.id)}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
