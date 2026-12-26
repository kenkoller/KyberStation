import { useId, type ReactNode } from 'react';
import type { HelpTopicId } from '@/lib/help/topics';

const NAME = 'text-ui-sm font-medium text-text-primary';
const ABOUT = 'mt-0.5 text-ui-xs text-text-secondary';

export const SMALL_BUTTON =
  'min-h-[32px] shrink-0 rounded-interactive border border-border-light px-3 text-ui-sm text-text-primary transition-colors hover:border-accent hover:text-accent phone:min-h-[44px]';

/** One setting: its name and a sentence, with the control beside them or below. */
export function Setting({ name, about, labels, below, children }: {
  name: string;
  about?: ReactNode;
  /** The id of the control that `name` labels; the sentence gets this id with `-about`. Left out when the control has a name of its own. */
  labels?: string;
  /** For what is wider than a button. */
  below?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`py-3 ${below ? 'space-y-2' : 'flex items-center justify-between gap-4'}`}>
      <div className="min-w-0">
        {labels ? <label htmlFor={labels} className={`block ${NAME}`}>{name}</label> : <p className={NAME}>{name}</p>}
        {about && <p id={labels && `${labels}-about`} className={ABOUT}>{about}</p>}
      </div>
      {children}
    </div>
  );
}

export function SwitchSetting({ name, about, on, onChange, help }: {
  name: string;
  about: string;
  on: boolean;
  onChange: (on: boolean) => void;
  help?: HelpTopicId;
}) {
  const id = useId();
  return (
    <Setting name={name} about={about} labels={id}>
      {/* The space around it is part of the button, for fingers. */}
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={on}
        aria-describedby={`${id}-about`}
        data-help={help}
        onClick={() => onChange(!on)}
        className="flex h-11 shrink-0 items-center rounded-full"
      >
        <span aria-hidden="true" className={`relative block h-6 w-11 rounded-full border transition-colors ${on ? 'border-accent bg-accent' : 'border-border-light bg-bg-deep'}`}>
          <span className={`absolute left-0.5 top-px h-5 w-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none ${on ? 'translate-x-[18px]' : ''}`} />
        </span>
      </button>
    </Setting>
  );
}

/** A few choices next to each other. */
export function Segments<T extends string | number>({ label, value, options, onPick, help }: {
  label: string;
  value: T;
  options: ReadonlyArray<{ id: T; label: string }>;
  onPick: (id: T) => void;
  help?: HelpTopicId;
}) {
  return (
    <div role="group" aria-label={label} data-help={help} className="inline-flex shrink-0 divide-x divide-border-subtle overflow-hidden rounded-interactive border border-border-light">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onPick(o.id)}
          className={`min-h-[32px] px-3 text-ui-sm transition-colors phone:min-h-[44px] ${
            o.id === value ? 'bg-accent-dim text-accent' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
