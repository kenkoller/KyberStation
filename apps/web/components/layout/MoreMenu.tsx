'use client';

// ─── Everything in the top bar that people need now and then, behind one button ───

import { useState, type ReactNode } from 'react';
import { Popover } from '@/components/shared/Popover';
import { HistorySteps } from '@/components/shared/HistoryMenu';
import { SettingsIcon } from '@/components/shared/SettingsIcon';
import { ShareDialog, ThemeDialog } from '@/components/shared/lazyParts';
import { redo } from '@/hooks/useUndoRedo';
import type { SoundSwitch } from '@/hooks/useSoundSwitch';
import { withBasePath } from '@/lib/basePath';
import { useHelpStore } from '@/stores/helpStore';
import { useHistoryStore } from '@/stores/historyStore';
import { useUIStore } from '@/stores/uiStore';

const ROW = 'flex min-h-[44px] w-full items-center justify-between gap-4 rounded-interactive px-2.5 text-left text-ui-sm text-text-primary transition-colors hover:bg-bg-surface disabled:text-text-muted disabled:hover:bg-transparent desktop:min-h-[34px]';

function Row({ help, onClick, disabled, note, children }: { help: string; onClick: () => void; disabled?: boolean; note?: ReactNode; children: ReactNode }) {
  return (
    <button type="button" data-help={help} disabled={disabled} onClick={onClick} className={ROW}>
      {children}
      {note && <span className="min-w-0 truncate text-ui-xs text-text-muted">{note}</span>}
    </button>
  );
}

const SPEEDS: Record<number, string> = { 1: 'Normal', 0.5: 'Half', 0.25: 'A quarter' };

interface MoreMenuProps {
  onSettings: () => void;
  onSetUp: () => void;
  onShortcuts?: () => void;
  /** On a phone or tablet the menu also holds what has no room in the bar. */
  compact?: { sound: SoundSwitch };
  className: string;
}

export function MoreMenu({ onSettings, onSetUp, onShortcuts, compact, className }: MoreMenuProps) {
  const [dialog, setDialog] = useState<'theme' | 'share' | null>(null);
  return (
    <>
      <Popover
        label="More"
        help="more-menu"
        title={compact ? 'Share, sound, settings and more' : 'Settings, theme, keyboard shortcuts and guides'}
        width={compact ? 300 : 250}
        wrapperClassName="shrink-0"
        className={className}
        button={
          <>
            <span className="sr-only">More</span>
            {compact ? (
              <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><circle cx="3" cy="9" r="1.6" /><circle cx="9" cy="9" r="1.6" /><circle cx="15" cy="9" r="1.6" /></svg>
            ) : (
              <SettingsIcon />
            )}
          </>
        }
      >
        {(close) => {
          const go = (then: () => void) => () => { close(); then(); };
          return (
            <div className="-m-1.5">
              {compact && <OnScreen sound={compact.sound} share={go(() => setDialog('share'))} go={go} />}
              <Row help="settings" onClick={go(onSettings)}>Settings</Row>
              <Row help="theme" onClick={go(() => setDialog('theme'))}>Theme</Row>
              {onShortcuts && <Row help="shortcuts" onClick={go(onShortcuts)} note={<kbd className="font-mono">?</kbd>}>Keyboard shortcuts</Row>}
              <a href={withBasePath('/docs')} target="_blank" rel="noopener" data-help="docs" onClick={close} className={ROW}>
                Guides <span className="text-ui-xs text-text-muted">in a new tab</span>
              </a>
              <Row help="wizard" onClick={go(onSetUp)}>Set up my saber</Row>
            </div>
          );
        }}
      </Popover>
      {dialog === 'theme' && <ThemeDialog onClose={() => setDialog(null)} />}
      {dialog === 'share' && <ShareDialog onClose={() => setDialog(null)} />}
    </>
  );
}

/** What a computer shows in the bar and above the blade. */
function OnScreen({ sound, share, go }: { sound: SoundSwitch; share: () => void; go: (then: () => void) => () => void }) {
  const [history, setHistory] = useState(false);
  const canRedo = useHistoryStore((s) => s.canRedo);
  const redoLabel = useHistoryStore((s) => s.redoLabel);
  const helping = useHelpStore((s) => s.on);
  const { isPaused, togglePause, timeScale, cycleTimeScale, toggleFullscreen } = useUIStore();
  return (
    <div className="mb-1 border-b border-border-subtle pb-1">
      <Row help="undo" onClick={redo} disabled={!canRedo} note={redoLabel}>Redo</Row>
      <button type="button" data-help="history" aria-expanded={history} onClick={() => setHistory(!history)} className={ROW}>
        History <span aria-hidden="true" className="text-text-muted">{history ? '▴' : '▾'}</span>
      </button>
      {history && <div className="pb-2"><HistorySteps close={go(() => {})} /></div>}
      <Row help="share" onClick={share}>Share</Row>
      <Row help="sound" onClick={go(sound.press)}>{sound.on ? 'Turn the sound off' : 'Turn the sound on'}</Row>
      <Row help="pause" onClick={go(() => togglePause('full'))}>{isPaused ? 'Go on' : 'Pause the blade'}</Row>
      <Row help="speed" onClick={cycleTimeScale} note={SPEEDS[timeScale] ?? `${timeScale}×`}>Speed of the blade</Row>
      <Row help="fullscreen" onClick={go(toggleFullscreen)}>Blade on the full screen</Row>
      <Row help="help" onClick={go(() => useHelpStore.getState().setOn(!helping))}>{helping ? 'Leave Help' : 'Help: press anything to learn what it does'}</Row>
    </div>
  );
}
