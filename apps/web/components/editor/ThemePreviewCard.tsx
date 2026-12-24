'use client';

import type { CanvasTheme } from '@/lib/canvasThemes';

interface ThemePreviewCardProps {
  theme: CanvasTheme;
  isActive: boolean;
  onClick: () => void;
}

/** A small picture of the app in this theme, and its name. */
export function ThemePreviewCard({ theme, isActive, onClick }: ThemePreviewCardProps) {
  const { accent, crystalColor } = theme.ui;
  return (
    <button
      type="button"
      aria-pressed={isActive}
      onClick={onClick}
      className="overflow-hidden rounded-lg border text-left font-sans transition-colors hover:border-border-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      style={{
        borderColor: isActive ? 'rgb(var(--accent))' : 'var(--border-subtle)',
        boxShadow: isActive ? 'inset 0 0 0 1px rgb(var(--accent))' : 'none',
      }}
    >
      <span className="relative block h-[52px]" style={{ backgroundColor: theme.bgColor }} aria-hidden="true">
        <span
          className="absolute left-2.5 right-2.5 top-1/2 h-1 -translate-y-1/2 rounded-sm"
          style={{ backgroundColor: crystalColor, boxShadow: `0 0 8px 2px ${crystalColor}80, 0 0 16px 4px ${crystalColor}40` }}
        />
        <span className="absolute bottom-1.5 left-2.5 flex gap-1.5">
          {[0.8, 0.5, 0.35].map((strength) => (
            <span key={strength} className="h-1 w-1 rounded-full" style={{ backgroundColor: `rgb(${accent} / ${strength})` }} />
          ))}
        </span>
      </span>
      <span className="block truncate bg-bg-surface px-2 py-1 text-ui-xs text-text-primary">{theme.label}</span>
    </button>
  );
}
