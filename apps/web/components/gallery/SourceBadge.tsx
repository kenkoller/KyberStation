import type { Preset } from '@kyberstation/presets';

/**
 * Says where a design comes from. A preset that isn't marked either way, such
 * as one from a novel or a game, gets no badge: don't claim what we don't know.
 */
export function SourceBadge({ preset }: { preset: Preset }) {
  const fromScreen = preset.screenAccurate === true;
  if (!fromScreen && preset.screenAccurate === undefined && (preset.continuity ?? 'canon') === 'canon') return null;
  return (
    <span
      className={`inline-flex items-center gap-1 font-mono uppercase tracking-[0.08em] text-ui-xs ${fromScreen ? 'text-accent' : 'text-text-muted'}`}
      title={
        fromScreen
          ? 'Modeled on a blade from the films and shows. The colors and timing are our reading of them.'
          : 'A free interpretation. No blade in the films or shows looks like this.'
      }
    >
      <span aria-hidden="true">{fromScreen ? '✓' : '✦'}</span>
      {fromScreen ? 'As on screen' : 'Own version'}
    </span>
  );
}
