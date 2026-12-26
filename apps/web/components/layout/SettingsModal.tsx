'use client';

import { useCallback, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityControls } from '@/components/editor/AccessibilityPanel';
import { BladeLookSwitch } from '@/components/shared/BladeLookSwitch';
import { ThemeDialog } from '@/components/shared/lazyParts';
import { useAurebesh } from '@/hooks/useAurebesh';
import { useModalDialog } from '@/hooks/useModalDialog';
import type { AurebeshMode, AurebeshVariant } from '@/lib/aurebesh';
import { getThemeById } from '@/lib/canvasThemes';
import type { HelpTopicId } from '@/lib/help/topics';
import { useAccessibilityStore, type DensityMode } from '@/stores/accessibilityStore';
import { useTickerStore } from '@/stores/tickerStore';
import { useUIStore } from '@/stores/uiStore';
import { JumpList, useJumps, type Jump } from './settings/JumpList';
import { Segments, Setting, SMALL_BUTTON, SwitchSetting } from './settings/parts';

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Opens the list of keyboard shortcuts, after Settings has closed. Without it there is no button for it. */
  onShortcuts?: () => void;
}

const LOOK: Jump = { id: 'settings-look', title: 'Look' };
const SEEING: Jump = { id: 'settings-seeing', title: 'Easier to see' };
const PREVIEW: Jump = { id: 'settings-preview', title: 'Preview' };
const KEYS: Jump = { id: 'settings-keys', title: 'Keyboard' };
const PAGES: Jump = { id: 'settings-pages', title: 'Pages' };
const FEEDBACK: Jump = { id: 'settings-feedback', title: 'Feedback' };

/** One heading of the page. Jumps put the focus on it. */
function Part({ part, help, children }: { part: Jump; help?: HelpTopicId; children: ReactNode }) {
  return (
    <section id={part.id} tabIndex={-1} data-help={help} aria-labelledby={`${part.id}-title`} className="scroll-mt-1 pb-7 focus:outline-none">
      <h3 id={`${part.id}-title`} className="border-b border-border-light pb-1.5 text-ui-lg font-semibold text-text-primary">{part.title}</h3>
      <div className="divide-y divide-border-subtle">{children}</div>
    </section>
  );
}

export function SettingsModal({ isOpen, onClose, onShortcuts }: SettingsModalProps) {
  // The dialog takes the focus again when it gets another `onClose`, so it gets one for good.
  const latestClose = useRef(onClose);
  latestClose.current = onClose;
  const close = useCallback(() => latestClose.current(), []);
  const { dialogRef } = useModalDialog<HTMLDivElement>({ isOpen, onClose: close });

  const page = useRef<HTMLDivElement>(null);
  const hasKeys = onShortcuts !== undefined;
  const parts = useMemo(() => [LOOK, SEEING, PREVIEW, ...(hasKeys ? [KEYS] : []), PAGES, FEEDBACK], [hasKeys]);
  const { current, go } = useJumps(page, parts, isOpen);

  if (!isOpen) return null;
  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 phone:p-0"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="flex h-[min(720px,100%)] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border-light bg-bg-secondary shadow-2xl phone:h-full phone:rounded-none phone:border-0">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border-subtle px-5 py-3 phone:px-4">
          <div>
            <h2 id="settings-modal-title" className="text-ui-xl font-semibold text-text-primary">Settings</h2>
            <p className="text-ui-xs text-text-secondary">For KyberStation itself. Your blades stay as they are. Each change is saved at once.</p>
          </div>
          <button type="button" onClick={onClose} className={SMALL_BUTTON}>Done</button>
        </header>
        <div className="flex min-h-0 flex-1 phone:flex-col">
          <JumpList jumps={parts} current={current} go={go} />
          <div ref={page} className="min-w-0 flex-1 overflow-y-auto px-6 pt-4 phone:px-4">
            <Part part={LOOK}><Look /></Part>
            <Part part={SEEING} help="seeing"><AccessibilityControls /></Part>
            <Part part={PREVIEW}><Preview /></Part>
            {onShortcuts && (
              <Part part={KEYS}>
                <Setting name="Keys for the editor" about="Everything you can do with a key, in one list. The ? key opens it too.">
                  <button type="button" data-help="shortcuts" onClick={() => { onClose(); onShortcuts(); }} className={SMALL_BUTTON}>Keyboard shortcuts</button>
                </Setting>
              </Part>
            )}
            <Part part={PAGES}><Pages /></Part>
            <Part part={FEEDBACK}><Feedback /></Part>
          </div>
        </div>
      </div>
    </div>
  );
}

const SELECT = 'min-h-[32px] rounded-interactive border border-border-light bg-bg-deep px-2 text-ui-sm text-text-primary phone:min-h-[44px]';

const AUREBESH: ReadonlyArray<{ id: AurebeshMode; label: string; about: string }> = [
  { id: 'off', label: 'Off', about: 'Off: plain English everywhere.' },
  { id: 'labels', label: 'Headings', about: 'Headings: only headings and labels change.' },
  { id: 'full', label: 'Everything', about: 'Everything: hard to read. Come back here to switch it off.' },
];

function Look() {
  const id = useId();
  const [picking, setPicking] = useState(false);
  // Always the same one, or the focus would leave the theme that was picked.
  const donePicking = useCallback(() => setPicking(false), []);
  const theme = getThemeById(useUIStore((s) => s.canvasTheme));
  const { mode, setMode, variant, setVariant } = useAurebesh();
  const strip = useTickerStore((s) => s.on);
  const setStrip = useTickerStore((s) => s.setOn);
  return (
    <>
      <Setting name="Theme" about="The colors of KyberStation.">
        <span className="flex min-w-0 items-center gap-2.5">
          <span aria-hidden="true" className="h-8 w-12 shrink-0 rounded border border-border-light p-1.5 phone:hidden" style={{ backgroundColor: theme.bgColor }}>
            <span className="mt-[7px] block h-1 rounded-sm" style={{ backgroundColor: theme.ui.crystalColor }} />
          </span>
          <span className="truncate text-ui-sm text-text-secondary">{theme.label}</span>
          <button type="button" aria-haspopup="dialog" data-help="theme" aria-label="Change the theme" onClick={() => setPicking(true)} className={SMALL_BUTTON}>Change</button>
        </span>
      </Setting>
      <Setting name="Blade look" about="With the white core of a photo, or the rich color you see in a room.">
        <BladeLookSwitch className="phone:[&>button]:min-h-[44px]" />
      </Setting>
      <Setting name="Aurebesh" about={<>The alphabet of Star Wars, for the words in the app. {AUREBESH.find((a) => a.id === mode)?.about}</>} below>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2" data-help="aurebesh">
          <Segments label="Aurebesh" value={mode} options={AUREBESH} onPick={setMode} />
          <span className="flex items-center gap-2 text-ui-sm text-text-secondary">
            <label htmlFor={id}>Letters</label>
            <select id={id} value={variant} onChange={(e) => setVariant(e.target.value as AurebeshVariant)} className={SELECT}>
              <option value="canon">Canon, the usual ones</option>
              <option value="canon-tech">Canon, like a machine</option>
              <option value="legends">Legends, the older ones</option>
              <option value="legends-tech">Legends, like a machine</option>
            </select>
          </span>
        </div>
      </Setting>
      <SwitchSetting name="Aurebesh strip" about="A line of moving Aurebesh at the bottom of the screen." on={strip} onChange={setStrip} />
      {picking && <ThemeDialog onClose={donePicking} />}
    </>
  );
}

const SPEEDS = [
  { id: 1, label: 'Normal' },
  { id: 0.5, label: 'Half' },
  { id: 0.25, label: 'A quarter' },
];

function Preview() {
  const id = useId();
  const exact = useUIStore((s) => s.hardwarePreview);
  const setExact = useUIStore((s) => s.setHardwarePreview);
  const speed = useUIStore((s) => s.timeScale);
  const setSpeed = useUIStore((s) => s.setTimeScale);
  const release = useAccessibilityStore((s) => s.effectAutoRelease);
  const setRelease = useAccessibilityStore((s) => s.setEffectAutoRelease);
  return (
    <>
      <SwitchSetting
        name="Show the blade exactly as the saber will"
        about="The preview runs the code your saber gets. Leave this on. Turned off, a simpler drawing takes its place: lighter work for a slow computer, but it can differ from the saber."
        on={exact}
        onChange={setExact}
        help="exact-preview"
      />
      <Setting name="Speed of the blade" about="Slow it down to look closely at an ignition or an effect. The speed button above the blade does the same.">
        <Segments label="Speed of the blade" value={speed} options={SPEEDS} onPick={setSpeed} help="speed" />
      </Setting>
      <SwitchSetting
        name="Long effects end by themselves"
        about="Lockup, drag, melt, lightning and force stay on until you press them again. With this on they end after a few seconds."
        on={release.enabled}
        onChange={(enabled) => setRelease({ enabled })}
      />
      {release.enabled && (
        <Setting name="End after" labels={id} about="How long such an effect lasts on the screen. The saber isn’t changed.">
          <span className="flex shrink-0 items-center gap-3">
            <input
              id={id}
              aria-describedby={`${id}-about`}
              type="range"
              min={1}
              max={15}
              step={1}
              value={release.seconds}
              onChange={(e) => setRelease({ seconds: Number(e.target.value) })}
              aria-valuetext={`${release.seconds} seconds`}
              className="w-40 accent-[rgb(var(--accent))] phone:w-28"
            />
            <span className="w-8 text-right font-mono text-ui-sm tabular-nums text-text-secondary">{release.seconds} s</span>
          </span>
        </Setting>
      )}
    </>
  );
}

const ROWS: ReadonlyArray<{ id: DensityMode; label: string }> = [
  { id: 'ssl', label: 'Compact' },
  { id: 'ableton', label: 'Normal' },
  { id: 'mutable', label: 'Roomy' },
];

function Pages() {
  const rows = useAccessibilityStore((s) => s.density);
  const setRows = useAccessibilityStore((s) => s.setDensity);
  const crystal = useAccessibilityStore((s) => s.showCrystal);
  const setCrystal = useAccessibilityStore((s) => s.setShowCrystal);
  const resetSizes = useUIStore((s) => s.resetLayoutSizes);
  return (
    <>
      <Setting name="Height of the rows" about="On the Layers and Reactions pages. Compact shows more, Roomy is easier to hit with a finger.">
        <Segments label="Height of the rows" value={rows} options={ROWS} onPick={setRows} help="density" />
      </Setting>
      <Setting name="Sizes on the screen" about="Puts every part of the editor you made larger or smaller back to its normal size.">
        <button type="button" onClick={resetSizes} title="Puts every part of the editor back to its normal size" className={SMALL_BUTTON}>Reset</button>
      </Setting>
      <SwitchSetting
        name="Show the crystal page"
        about="Adds a page under Your saber with your design as a kyber crystal in 3D. An experiment, still rough."
        on={crystal}
        onChange={setCrystal}
      />
    </>
  );
}

const REPO = 'https://github.com/kenkoller/KyberStation';
const ISSUES: ReadonlyArray<{ label: string; about: string; to: string }> = [
  { label: 'Report a bug', about: 'Something is broken, or does what you don’t expect.', to: '/issues/new?template=bug_report.md&labels=bug' },
  { label: 'Suggest a feature', about: 'Something you would like to see here.', to: '/issues/new?template=feature_request.md&labels=enhancement' },
  { label: 'Ask for a blade style or preset', about: 'A new style, effect, ignition or character.', to: '/issues/new?template=style_request.md&labels=style-request' },
  { label: 'Ask a question', about: 'About KyberStation, or anything else.', to: '/issues/new' },
];

function Feedback() {
  return (
    <div className="space-y-3 py-3">
      <p className="text-ui-xs text-text-secondary">
        KyberStation is a hobby project, and what you write shapes what comes next. These open GitHub in a new tab. Anyone can read what is there; to write you need a free account.
      </p>
      <ul className="grid grid-cols-2 gap-2 phone:grid-cols-1">
        {ISSUES.map(({ label, about, to }) => (
          <li key={to}>
            <a href={REPO + to} target="_blank" rel="noopener noreferrer" className="block h-full rounded-panel border border-border-subtle bg-bg-surface px-3 py-2 transition-colors hover:border-border-light">
              <span className="block text-ui-sm font-medium text-text-primary">{label}</span>
              <span className="block text-ui-xs text-text-secondary">{about}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="text-ui-xs text-text-secondary">
        The code is open to everyone, under the MIT license:{' '}
        <a href={REPO} target="_blank" rel="noopener noreferrer" title="Opens the code of KyberStation on GitHub, in a new tab" className="text-accent underline underline-offset-2 hover:no-underline">KyberStation on GitHub</a>
      </p>
    </div>
  );
}
