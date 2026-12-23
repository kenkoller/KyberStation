'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { BladeConfig } from '@kyberstation/engine';
import { MiniSaber } from '@/components/shared/MiniSaber';
import { toast } from '@/lib/toastManager';
import { useBladeStore } from '@/stores/bladeStore';
import { useUserPresetStore, type UserPreset } from '@/stores/userPresetStore';

/** The user's own saved designs, above the library. Hidden until there are some. */
export function MyPresetsRow(): JSX.Element | null {
  const router = useRouter();
  const presets = useUserPresetStore((s) => s.presets);
  const hydrate = useUserPresetStore((s) => s.hydrate);
  const deletePreset = useUserPresetStore((s) => s.deletePreset);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (presets.length === 0) return null;

  const open = (preset: UserPreset) => {
    useBladeStore.getState().loadPreset(preset.config as BladeConfig);
    router.push('/editor');
  };

  const remove = (preset: UserPreset) => {
    if (!window.confirm(`Delete "${preset.name}"? This cannot be undone.`)) return;
    deletePreset(preset.id);
    toast.success(`Deleted "${preset.name}"`);
  };

  return (
    <section
      aria-labelledby="my-presets-heading"
      className="border-b border-border-subtle px-3 py-3 md:px-4"
      data-testid="gallery-my-presets"
    >
      <h2 id="my-presets-heading" className="text-ui-sm font-semibold text-text-primary mb-2">
        My presets <span className="font-normal text-text-muted">({presets.length})</span>
      </h2>
      <ul className="flex gap-3 overflow-x-auto pb-2">
        {presets.map((preset) => (
          <li
            key={preset.id}
            className="relative shrink-0 w-[260px] rounded-lg border border-border-subtle hover:border-accent-border bg-bg-card/60 overflow-hidden"
          >
            <button
              type="button"
              onClick={() => open(preset)}
              aria-label={`Open ${preset.name} in the editor`}
              className="block w-full text-left p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <MiniSaber
                config={preset.config as BladeConfig}
                hiltId="graflex"
                orientation="horizontal"
                bladeLength={170}
                bladeThickness={5}
                hiltLength={48}
                controlledIgnited
                animated={false}
                ariaLabel=""
              />
              <span className="block mt-2 pr-14 truncate text-ui-sm font-medium text-text-primary">
                {preset.name}
              </span>
            </button>
            <button
              type="button"
              onClick={() => remove(preset)}
              aria-label={`Delete ${preset.name}`}
              className="absolute right-2 bottom-2 px-2 py-1 rounded text-ui-xs text-text-muted hover:text-red-400"
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
