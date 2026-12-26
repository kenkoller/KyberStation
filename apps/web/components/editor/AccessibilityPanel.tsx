'use client';

import { useId } from 'react';
import { Setting, SMALL_BUTTON, SwitchSetting } from '@/components/layout/settings/parts';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import type { ColorblindMode } from '@/stores/accessibilityStore';

const COLORBLIND_OPTIONS: ReadonlyArray<{ value: ColorblindMode; label: string }> = [
  { value: 'none', label: 'The normal colors' },
  { value: 'deuteranopia', label: 'Red and green look alike (deuteranopia)' },
  { value: 'protanopia', label: 'Red looks dark (protanopia)' },
  { value: 'tritanopia', label: 'Blue and yellow look alike (tritanopia)' },
];

const SIGNS = [['OK', '--status-ok'], ['Warning', '--status-warn'], ['Error', '--status-error'], ['Info', '--status-info']] as const;

/** Part of Settings: larger text, more contrast, less motion and glow. */
export function AccessibilityControls() {
  const id = useId();
  const s = useAccessibilityStore();
  return (
    <>
      <Setting name="Text size" labels={`${id}-size`} about="All the text in the editor.">
        <span className="flex shrink-0 items-center gap-3">
          <input
            id={`${id}-size`}
            data-help="font-size"
            type="range"
            min={0.8}
            max={1.5}
            step={0.05}
            value={s.fontScale}
            onChange={(e) => s.setFontScale(Number(e.target.value))}
            aria-valuetext={`${Math.round(s.fontScale * 100)} percent`}
            className="w-40 accent-[rgb(var(--accent))] phone:w-28"
          />
          <span className="w-11 text-right font-mono text-ui-sm tabular-nums text-text-secondary">{Math.round(s.fontScale * 100)}%</span>
        </span>
      </Setting>
      <SwitchSetting name="High contrast" about="Pure white text on black, with stronger lines and brighter colors." on={s.highContrast} onChange={s.setHighContrast} help="contrast" />
      <Setting name="Colors you can tell apart" labels={`${id}-colors`} about="Changes the colors for good, careful and wrong. Your blade stays the same." below>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <select
            id={`${id}-colors`}
            data-help="colorblind"
            value={s.colorblindMode}
            onChange={(e) => s.setColorblindMode(e.target.value as ColorblindMode)}
            className="min-h-[32px] min-w-0 max-w-full rounded-interactive border border-border-light bg-bg-deep px-2 text-ui-sm text-text-primary phone:min-h-[44px]"
          >
            {COLORBLIND_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
          </select>
          <span className="flex gap-3 text-ui-xs text-text-secondary">
            {SIGNS.map(([name, color]) => (
              <span key={name} className="flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: `rgb(var(${color}))` }} />
                {name}
              </span>
            ))}
          </span>
        </div>
      </Setting>
      <SwitchSetting name="Less motion" about="No moving decoration in the app. The blade itself still moves." on={s.reducedMotion} onChange={s.setReducedMotion} help="motion" />
      <SwitchSetting name="Less glow" about="Less than half the glow around the blade, for eyes that are sensitive to light." on={s.reduceBloom} onChange={s.setReduceBloom} help="glow" />
      <Setting name="Back to normal" about="Sets everything under this heading back to how it was at the start.">
        <button type="button" onClick={s.reset} data-help="reset-seeing" className={SMALL_BUTTON}>Reset these</button>
      </Setting>
    </>
  );
}
