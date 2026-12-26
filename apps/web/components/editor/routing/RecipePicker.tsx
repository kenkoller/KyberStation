'use client';

// ─── Ready-made live sliders, added to the current blade with one click ───

import { useEffect, useState } from 'react';
import { LIVE_SLIDER_EXAMPLES, type LiveSliderExample } from '@/lib/examples/liveSliders';
import { useBladeStore } from '@/stores/bladeStore';

export function RecipePicker({ onLoaded }: { onLoaded?: (firstId: string) => void }) {
  const addBinding = useBladeStore((s) => s.addBinding);
  const [lastLoaded, setLastLoaded] = useState<string | null>(null);

  useEffect(() => {
    if (!lastLoaded) return;
    const timer = setTimeout(() => setLastLoaded(null), 2500);
    return () => clearTimeout(timer);
  }, [lastLoaded]);

  const loadRecipe = (example: LiveSliderExample) => {
    const added = example.make();
    added.forEach(addBinding);
    setLastLoaded(example.name);
    onLoaded?.(added[0]!.id);
  };

  return (
    <div className="flex flex-col gap-1.5 p-2 rounded border border-border-subtle bg-bg-deep/40">
      <div className="flex items-center justify-between gap-2">
        <span className="text-ui-xs text-text-muted">Examples</span>
        <span className="text-ui-xs" style={{ color: 'rgb(var(--status-ok))' }} aria-live="polite">
          {lastLoaded && `Added ${lastLoaded}`}
        </span>
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
        {LIVE_SLIDER_EXAMPLES.map((recipe) => (
          <button
            key={recipe.id}
            type="button"
            onClick={() => loadRecipe(recipe)}
            className="text-left min-h-[28px] px-2 py-1.5 rounded border border-border-subtle bg-bg-surface text-ui-xs text-text-primary hover:border-accent hover:bg-accent/5 transition-colors"
          >
            {recipe.name}
            <span className="block text-text-secondary">{recipe.says}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
