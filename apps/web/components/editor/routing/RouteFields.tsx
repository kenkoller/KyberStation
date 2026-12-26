'use client';

// ─── The fields of a live slider, shared by the form and the editor ───

import type { ReactNode } from 'react';
import type { BindingCombinator, SerializedBinding } from '@kyberstation/engine';
import { describeRoutes, whatRouteNeeds, type BladeConfig as ExportConfig } from '@kyberstation/codegen';
import { useBladeStore } from '@/stores/bladeStore';
import { SLIDER_HELP, type SliderKey } from '@/lib/sliderHelp';
import { getModulatableParameters } from '@/lib/parameterGroups';
import {
  COMBINE_MODES,
  EVENT_ONLY_SOURCES,
  SOURCE_GROUPS,
  eventKey,
  fromSourceKey,
  sourceColor,
  sourceName,
  sourceSays,
  whyNoRoute,
} from '@/lib/routing';

const SELECT =
  'w-full min-h-[28px] phone:min-h-[44px] bg-bg-surface border border-border-subtle rounded px-2 py-1 text-ui-xs text-text-primary focus:outline-none focus:border-accent';

/** How strong a route is. Said the same in the form and in the list. */
export const AMOUNT_SAYS = 'How much of the slider the source moves. 100% is all the way.';

function Field({ id, label, hint, children }: { id: string; label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="flex items-center justify-between text-ui-xs text-text-muted mb-1">
        {label}
      </label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-ui-xs text-text-muted mt-1 leading-relaxed">{hint}</p>}
    </div>
  );
}

export function SourceField({ id, value, onChange }: { id: string; value: string; onChange: (key: string) => void }) {
  const known = SOURCE_GROUPS.some((g) => g.modulatorIds.includes(value)) || EVENT_ONLY_SOURCES.some((e) => eventKey(e) === value);
  return (
    <Field id={id} label="Source" hint={sourceSays(value)}>
      <select
        id={id}
        aria-describedby={`${id}-hint`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={SELECT}
        style={{ color: sourceColor(fromSourceKey(value).source) }}
      >
        {!known && <option value={value}>{sourceName(value)}</option>}
        {SOURCE_GROUPS.map((group) => (
          <optgroup key={group.id} label={group.label}>
            {group.modulatorIds.map((source) => (
              <option key={source} value={source}>
                {sourceName(source)}
              </option>
            ))}
            {group.id === 'button' &&
              EVENT_ONLY_SOURCES.map((event) => (
                <option key={event} value={eventKey(event)}>
                  {sourceName(eventKey(event))}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </Field>
  );
}

/** By itself Shimmer only works on some styles. A live slider adds it to any of them. */
const targetSays = (path: string) =>
  path === 'shimmer'
    ? 'Small, uneven changes in brightness, so the blade looks alive. A live slider brings it to every style.'
    : SLIDER_HELP[path as SliderKey] ?? 'What the source moves.';

export function TargetField({ id, value, onChange }: { id: string; value: string; onChange: (path: string) => void }) {
  const parameters = getModulatableParameters();
  const config = useBladeStore((s) => s.config);
  const needs = whyNoRoute(value) ?? whatRouteNeeds(config as unknown as ExportConfig, value);
  return (
    <Field id={id} label="Slider" hint={needs ?? targetSays(value)}>
      <select id={id} aria-describedby={`${id}-hint`} value={value} onChange={(e) => onChange(e.target.value)} className={SELECT}>
        {!parameters.some((p) => p.path === value) && <option value={value}>{value}</option>}
        {parameters.map((p) => (
          <option key={p.path} value={p.path}>
            {p.displayName}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function CombineField({
  id,
  value,
  onChange,
}: {
  id: string;
  value: BindingCombinator;
  onChange: (mode: BindingCombinator) => void;
}) {
  return (
    <Field id={id} label="Combine" hint={COMBINE_MODES.find((mode) => mode.id === value)?.says}>
      <select id={id} aria-describedby={`${id}-hint`} value={value} onChange={(e) => onChange(e.target.value as BindingCombinator)} className={SELECT}>
        {COMBINE_MODES.map((mode) => (
          <option key={mode.id} value={mode.id}>
            {mode.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function AmountField({ id, value, onChange }: { id: string; value: number; onChange: (amount: number) => void }) {
  const percent = Math.round(value * 100);
  return (
    <Field
      id={id}
      label={
        <>
          <span>Amount</span>
          <span className="font-mono tabular-nums text-text-secondary">{percent}%</span>
        </>
      }
      hint={AMOUNT_SAYS}
    >
      <input
        id={id}
        aria-describedby={`${id}-hint`}
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-6 accent-accent"
        aria-label={`Amount, currently ${percent} percent`}
      />
    </Field>
  );
}

/** What each route of these does in the export, by id. */
export function useRouteNotes(bindings: readonly SerializedBinding[]): ReadonlyMap<string, { live: boolean; note: string | null }> {
  const config = useBladeStore((s) => s.config);
  if (bindings.length === 0) return new Map();
  const reports = describeRoutes({ ...config, modulation: { version: 1, bindings } } as unknown as ExportConfig);
  return new Map(reports.map(({ id, live, note }) => [id, { live, note }]));
}

/** Says so when a route doesn't reach the saber, or needs something first. */
export function RouteNote({ report }: { report: { live: boolean; note: string | null } | undefined }) {
  if (!report?.note) return null;
  return (
    <p
      className="text-ui-xs leading-relaxed"
      style={{ color: report.live ? 'rgb(var(--text-muted))' : 'rgb(var(--status-warn))' }}
    >
      {report.live ? report.note : `Not on the saber: ${report.note}`}
    </p>
  );
}
