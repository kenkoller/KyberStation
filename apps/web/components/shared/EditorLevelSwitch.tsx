'use client';

import { useEditorLevelStore, type EditorLevel } from '@/stores/editorLevelStore';

const LEVELS: ReadonlyArray<{ id: EditorLevel; label: string; title: string }> = [
  { id: 'simple', label: 'Simple', title: 'The blade, and the choices most people need' },
  { id: 'advanced', label: 'Advanced', title: 'Every control. Your blade comes along' },
];

/** Moves between the two editors. The design stays as it is. */
export function EditorLevelSwitch({
  className = '',
  onIntent,
}: {
  className?: string;
  /** Runs when someone is about to use the switch, to fetch what it opens. */
  onIntent?: () => void;
}) {
  const level = useEditorLevelStore((s) => s.level);
  const setLevel = useEditorLevelStore((s) => s.setLevel);
  return (
    <div
      role="group"
      aria-label="Editor level"
      onPointerEnter={onIntent}
      onFocus={onIntent}
      className={`inline-flex shrink-0 rounded-lg p-0.5 bg-bg-surface border border-border-subtle font-sans ${className}`}
    >
      {LEVELS.map(({ id, label, title }) => (
        <button
          key={id}
          type="button"
          title={title}
          aria-pressed={level === id}
          onClick={() => setLevel(id)}
          className={`h-full min-h-[28px] px-1.5 [@media(min-width:360px)]:px-2.5 rounded-md text-ui-sm transition-colors ${
            level === id ? 'bg-accent-dim text-text-primary' : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
