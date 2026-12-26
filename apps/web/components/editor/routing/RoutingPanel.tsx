'use client';

// ─── Routing on one column, for narrow screens: sources, then routes ───

import { ModulatorPlateBar } from './ModulatorPlateBar';
import { BindingList } from './BindingList';
import { useBladeStore } from '@/stores/bladeStore';

export function RoutingPanel() {
  // Subscribe to just the binding count so divider re-renders when the
  // user adds/removes bindings without thrashing on unrelated config
  // edits. Numeric primitive selectors are reference-stable in zustand.
  const bindingCount = useBladeStore(
    (s) => s.config.modulation?.bindings.length ?? 0,
  );

  return (
    <div className="flex flex-col gap-3" data-testid="routing-panel">
      {/* MODULATORS — section header + plate bar */}
      <section
        data-testid="routing-panel-modulators"
        aria-label="Sources"
        className="flex flex-col gap-2"
      >
        <h4 className="text-ui-xs text-text-muted px-1">
          Sources
        </h4>
        <ModulatorPlateBar />
      </section>

      {/* Divider with live binding count */}
      <div
        className="flex items-center gap-2 px-1 select-none"
        data-testid="routing-panel-divider"
        aria-hidden="true"
      >
        <span
          aria-hidden="true"
          className="flex-1 border-t border-border-subtle"
        />
        <span className="text-ui-xs text-text-muted">
          Live sliders
          <span
            className="ml-1.5 tabular-nums"
            data-testid="routing-panel-binding-count"
          >
            ({bindingCount})
          </span>
        </span>
        <span
          aria-hidden="true"
          className="flex-1 border-t border-border-subtle"
        />
      </div>

      {/* BINDINGS — list + RecipePicker + AddBindingForm + empty state */}
      <section
        data-testid="routing-panel-bindings"
        aria-label="Live sliders"
        className="flex flex-col gap-2"
      >
        <BindingList />
      </section>
    </div>
  );
}
