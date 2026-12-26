'use client';

/** Lights the blade or puts it out. The word says what a press does. */
export function TurnOnButton({ isOn, onClick, className = '' }: { isOn: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-help="ignite"
      title={isOn ? 'Turn the blade off. Key: Space' : 'Turn the blade on. Key: Space'}
      className={`shrink-0 whitespace-nowrap rounded border font-semibold transition-colors ${
        isOn
          ? 'border-border-light bg-bg-surface text-text-primary hover:border-accent-border'
          : 'border-accent bg-accent-dim text-accent'
      } ${className}`}
    >
      {isOn ? 'Turn off' : 'Turn on'}
    </button>
  );
}
