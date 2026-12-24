'use client';

// ─── Ready-made routes, added to the current blade with one click ───

import { useEffect, useState } from 'react';
import { MODULATION_RECIPES } from '@kyberstation/presets';
import { useBladeStore } from '@/stores/bladeStore';
import { newBindingId } from '@/lib/routing';

export function RecipePicker({ onLoaded }: { onLoaded?: (firstId: string) => void }) {
  const addBinding = useBladeStore((s) => s.addBinding);
  const [lastLoaded, setLastLoaded] = useState<string | null>(null);

  useEffect(() => {
    if (!lastLoaded) return;
    const timer = setTimeout(() => setLastLoaded(null), 2500);
    return () => clearTimeout(timer);
  }, [lastLoaded]);

  const loadRecipe = (recipe: (typeof MODULATION_RECIPES)[number]) => {
    // Fresh ids, so the same recipe can be added twice.
    const ids = recipe.bindings.map((binding) => {
      const id = newBindingId();
      addBinding({ ...binding, id });
      return id;
    });
    setLastLoaded(recipe.name);
    if (ids[0]) onLoaded?.(ids[0]);
  };

  return (
    <div className="flex flex-col gap-1.5 p-2 rounded border border-border-subtle bg-bg-deep/40">
      <div className="flex items-center justify-between gap-2">
        <span className="text-ui-xs text-text-muted">Ready-made routes</span>
        <span className="text-ui-xs" style={{ color: 'rgb(var(--status-ok))' }} aria-live="polite">
          {lastLoaded && `Added ${lastLoaded}`}
        </span>
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
        {MODULATION_RECIPES.map((recipe) => (
          <button
            key={recipe.id}
            type="button"
            onClick={() => loadRecipe(recipe)}
            className="text-left min-h-[28px] px-2 py-1.5 rounded border border-border-subtle bg-bg-surface text-ui-xs text-text-primary hover:border-accent hover:bg-accent/5 transition-colors"
          >
            {recipe.name}
            <span className="block text-text-secondary">{recipe.description}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
