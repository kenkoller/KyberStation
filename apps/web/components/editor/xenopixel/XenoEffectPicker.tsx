'use client';

import { XENO_BLADE_EFFECTS } from '@kyberstation/boards';

export interface XenoEffectPickerProps {
  selectedEffect: number;
  onSelectEffect: (id: number) => void;
}

/** One-line description for each blade effect ID. */
function getEffectDescription(id: number): string {
  switch (id) {
    case 0: return 'Flames';
    case 1: return 'One steady color';
    case 2: return 'Flickers and crackles';
    case 3: return 'All colors, one after the other';
    case 4: return 'Pieces of different colors';
    case 5: return 'Bright cracks';
    case 6: return 'Slowly brighter and dimmer';
    case 7: return 'Flashes fast';
    default: return '';
  }
}

export function XenoEffectPicker({ selectedEffect, onSelectEffect }: XenoEffectPickerProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-text-primary">
        Blade Effect
      </h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {XENO_BLADE_EFFECTS.map((effect) => {
          const isSelected = selectedEffect === effect.id;
          return (
            <button
              key={effect.id}
              type="button"
              onClick={() => onSelectEffect(effect.id)}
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
                {getEffectDescription(effect.id)}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
