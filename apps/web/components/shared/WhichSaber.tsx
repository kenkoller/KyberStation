'use client';

// "Which saber do you have?", for both editors. Once it is answered it folds
// into one line, so the next step is right under it.

import { useEffect, useRef, useState } from 'react';
import { ALL_SABERS, knownSaber, type SaberId } from '@/lib/saberPaths';
import { useInstallStore } from '@/stores/installStore';
import { useSaberProfileStore } from '@/stores/saberProfileStore';

interface WhichSaberProps {
  /** The answer so far; null when nobody has said. */
  saber: SaberId | null;
  onPick: (saber: SaberId) => void;
  /** Ask a saber on the USB cable, which may say itself which one it is. */
  look?: boolean;
}

export function WhichSaber({ saber, onPick, look: mayLook = true }: WhichSaberProps) {
  const profile = useSaberProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const look = useInstallStore((s) => s.look);
  const [changing, setChanging] = useState(false);
  const change = useRef<HTMLButtonElement>(null);
  const answered = useRef(false);
  const open = changing || saber === null;

  // One we have put software on before says itself which one it is.
  useEffect(() => {
    if (mayLook && saber === null) void look();
  }, [mayLook, saber, look]);

  // The button that was pressed is gone, so the keyboard goes on from here.
  useEffect(() => {
    if (open || !answered.current) return;
    answered.current = false;
    change.current?.focus();
  }, [open]);

  const sabers = [...(knownSaber(profile) === 'mine' ? [{ id: 'mine' as const, name: profile?.name ?? 'My saber' }] : []), ...ALL_SABERS];

  if (!open) {
    return (
      <div role="group" aria-label="Your saber" data-help="which-saber" className="flex w-full flex-wrap items-center gap-x-2 text-ui-base">
        <span className="text-text-secondary">Your saber:</span>
        <strong className="font-semibold text-text-primary">{sabers.find((s) => s.id === saber)?.name}</strong>
        <button ref={change} type="button" data-help="which-saber" aria-label="Change which saber you have" onClick={() => setChanging(true)}
          className="inline-flex min-h-11 items-center px-2 text-accent underline underline-offset-4">
          Change
        </button>
      </div>
    );
  }
  return (
    <div role="group" aria-label="Which saber do you have?" data-help="which-saber" className="w-full">
      <h3 className="mb-2 text-ui-lg font-semibold text-text-primary">Which saber do you have?</h3>
      <div className="flex flex-wrap gap-2">
        {sabers.map((s, i) => (
          <button key={s.id} type="button" aria-pressed={saber === s.id} data-autofocus={i === 0 || undefined}
            onClick={() => {
              answered.current = true;
              setChanging(false);
              onPick(s.id);
            }}
            className={`min-h-11 rounded-lg border px-4 py-2 text-ui-base transition-colors ${
              saber === s.id
                ? 'border-accent bg-accent-dim text-text-primary'
                : 'border-border-subtle bg-bg-surface text-text-secondary hover:border-border-light hover:text-text-primary'
            }`}>
            {s.name}
          </button>
        ))}
      </div>
    </div>
  );
}
