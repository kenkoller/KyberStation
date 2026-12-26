import { useId, useState, type ChangeEvent, type ReactNode } from 'react';
import { HelpTooltip } from '@/components/shared/HelpTooltip';
import type { HelpTopicId } from '@/lib/help/topics';

export const control =
  'min-h-[32px] w-full min-w-0 bg-bg-deep border border-border-subtle rounded-interactive px-2 py-1.5 text-ui-sm text-text-primary focus:outline-none focus:border-accent-border phone:min-h-[44px]';

export const link = 'min-h-[24px] underline text-accent';

/** One part of the Hardware page, on a card of its own. */
export function Part({ title, help, topic, children, testId }: { title: string; help?: string; topic?: HelpTopicId; children: ReactNode; testId?: string }) {
  return (
    <section aria-label={title} data-testid={testId} data-help={topic} className="min-w-0 space-y-3 rounded-panel border border-border-subtle bg-bg-surface/60 p-3">
      <h4 className="flex items-center gap-1 text-ui-sm font-semibold text-text-primary">
        {title}
        {help && <HelpTooltip about={title} text={help} />}
      </h4>
      {children}
    </section>
  );
}

/** A name above a control. The control gets the id. */
export function Field({ label, help, note, children }: { label: string; help?: string; note?: ReactNode; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center gap-1 text-ui-xs text-text-muted">
        <label htmlFor={id}>{label}</label>
        {help && <HelpTooltip about={label} text={help} />}
      </div>
      {children(id)}
      {note && <p className="mt-1 text-ui-xs text-text-muted">{note}</p>}
    </div>
  );
}

export function PickOne({ label, help, note, value, onPick, children }: {
  label: string;
  help?: string;
  note?: ReactNode;
  value: string | number;
  onPick: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <Field label={label} help={help} note={note}>
      {(id) => <select id={id} className={control} value={value} onChange={(e) => onPick(e.target.value)}>{children}</select>}
    </Field>
  );
}

/** Typing into a number. What isn't a usable number is not taken over, and goes away on leaving the field. */
export function useTypedNumber({ value, min, max, step = 1, onChange }: {
  value: number | undefined;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const usable = (text: string): number | null => {
    const n = Number(text);
    return text.trim() !== '' && n >= min && n <= max && (step !== 1 || Number.isInteger(n)) ? n : null;
  };
  const wrong = typed !== null && typed !== '' && usable(typed) === null;
  return {
    /** Said in place of the note while the number can't be used. */
    problem: wrong ? `From ${min} to ${max}.` : null,
    input: {
      type: 'number',
      inputMode: 'decimal',
      min,
      max,
      step,
      value: typed ?? value ?? '',
      'aria-invalid': wrong,
      onChange: (e: ChangeEvent<HTMLInputElement>) => {
        setTyped(e.target.value);
        const n = usable(e.target.value);
        if (n !== null) onChange(n);
      },
      onBlur: () => setTyped(null),
    } as const,
  };
}

export function NumberField({ label, help, note, value, min, max, step, onChange, testId }: {
  label: string;
  help?: string;
  note?: ReactNode;
  value: number | undefined;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  testId?: string;
}) {
  const { input, problem } = useTypedNumber({ value, min, max, step, onChange });
  return (
    <Field label={label} help={help} note={problem ?? note}>
      {(id) => <input id={id} {...input} data-testid={testId} className={`${control} font-mono tabular-nums`} />}
    </Field>
  );
}

export function Tick({ label, checked, onChange, help }: { label: ReactNode; checked: boolean; onChange: (on: boolean) => void; help?: HelpTopicId }) {
  return (
    <label className="flex min-h-[28px] items-center gap-2 text-ui-sm text-text-primary">
      <input type="checkbox" checked={checked} data-help={help} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** A few choices side by side, each with a line about it. */
export function Choices<Id extends string | number>({ label, options, value, onPick, help }: {
  label: string;
  options: ReadonlyArray<{ id: Id; label: string; about?: string }>;
  value: Id | undefined;
  onPick: (id: Id) => void;
  help?: HelpTopicId;
}) {
  return (
    <div role="group" aria-label={label} data-help={help} className="grid grid-cols-2 gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onPick(o.id)}
          className={`min-h-[32px] rounded-interactive border px-3 py-1.5 text-left text-ui-sm transition-colors ${
            o.id === value
              ? 'border-accent-border bg-accent-dim text-accent'
              : 'border-border-subtle bg-bg-surface text-text-secondary hover:border-border-light hover:text-text-primary'
          }`}
        >
          <span className="block font-medium">{o.label}</span>
          {o.about && <span className="mt-0.5 block text-ui-xs text-text-muted">{o.about}</span>}
        </button>
      ))}
    </div>
  );
}

const TONES = { error: '--status-error', warn: '--status-warn' };

/** What is wrong, read out when it appears. */
export function Problem({ children, testId, tone = 'error' }: { children: ReactNode; testId?: string; tone?: 'error' | 'warn' }) {
  return (
    <p
      role="alert"
      data-testid={testId}
      className="rounded-interactive border p-2 text-ui-sm text-text-primary"
      style={{ background: `rgb(var(${TONES[tone]}) / 0.1)`, borderColor: `rgb(var(${TONES[tone]}) / 0.5)` }}
    >
      {children}
    </p>
  );
}
