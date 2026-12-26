'use client';

// ─── What the blade is made of, in one row below it ───
//
// Each part says what it is now and opens its page below. The arrow beside it
// opens a small window to change it without leaving the page that is open.
// The sidebar leaves these pages out while the row is there (lib/rowPages.ts).

import type { ReactNode } from 'react';
import type { RGB } from '@kyberstation/engine';
import { DesignSourceBar } from '@/components/editor/live-code/DesignSourceBar';
import { Randomizer } from '@/components/editor/Randomizer';
import { surpriseMe } from '@/lib/surprise';
import { QuickSliders } from '@/components/editor/tuning/QuickSliders';
import { useTransitionTab, type IgnitionRetractionTab } from '@/components/editor/ignition-retraction/tabState';
import { lazyPart } from '@/components/shared/lazyPart';
import { MiniGalleryPicker } from '@/components/shared/MiniGalleryPicker';
import { Popover } from '@/components/shared/Popover';
import { TimeField } from '@/components/shared/TimeField';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { ignitionName, retractionName, styleName } from '@/lib/designNames';
import { aboutKey } from '@/lib/about';
import { changedParams, PARAM_GROUPS } from '@/lib/quickSliders';
import { secondColor } from '@/lib/secondColor';
import { showTransition } from '@/lib/showTransition';
import { fromHex, toCss, toHex } from '@/lib/ledColor';
import { useBladeStore } from '@/stores/bladeStore';
import { useUIStore, type SectionId } from '@/stores/uiStore';
import { colorNameOf, QuickColorChips } from './QuickColorChips';
import { IGNITION_ITEMS, RETRACTION_ITEMS } from './transitionItems';

/** Its pictures are only needed once someone opens the list. */
const StyleCards = lazyPart(() => import('./StyleCards').then((m) => m.StyleCards), { name: 'the styles' });

const main = 'flex min-w-0 flex-1 items-center gap-2 rounded-l-interactive py-1 pl-1.5 pr-1 text-left wide:pl-2.5';
const arrow = 'flex w-6 shrink-0 items-center justify-center rounded-r-interactive text-ui-xs text-text-muted transition-colors hover:text-text-primary aria-expanded:text-accent';

/** One thing the blade is made of: its page, and a small window for a quick change. */
function Part({ name, value, picture, title, help, section, tab, width, children }: {
  name: string;
  value: ReactNode;
  picture?: ReactNode;
  title: string;
  help: string;
  section: SectionId;
  /** The half of the page for ignition and retraction, which share one. */
  tab?: IgnitionRetractionTab;
  width?: number;
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const openTab = useTransitionTab((s) => s.tab);
  const here = useUIStore((s) => s.activeSection === section) && (!tab || tab === openTab);
  const open = () => {
    if (tab) useTransitionTab.getState().setTab(tab);
    useUIStore.getState().setActiveSection(section);
  };
  return (
    <div className={`flex min-w-0 flex-1 rounded-interactive border transition-colors ${here ? 'border-accent-border bg-accent-dim' : 'border-transparent hover:border-border-light hover:bg-bg-surface has-[[aria-expanded=true]]:border-accent-border has-[[aria-expanded=true]]:bg-bg-surface'}`}>
      <button type="button" onClick={open} aria-current={here ? 'page' : undefined} title={title} data-help={`page:${section}`} className={main}>
        {picture}
        <span className="min-w-0 flex-1">
          <span className={`block text-ui-xs leading-tight ${here ? 'text-accent' : 'text-text-muted'}`}>{name}</span>
          <span className="block truncate text-ui-sm leading-tight text-text-primary">{value}</span>
        </span>
      </button>
      <Popover label={name} help={help} title={`Change the ${name.toLowerCase()} here`} width={width} wrapperClassName="flex" className={arrow}
        button={<><span className="sr-only">Change the {name.toLowerCase()} here</span><span aria-hidden="true">▾</span></>}>
        {children}
      </Popover>
    </div>
  );
}

function PageLink({ section, tab, close, children }: { section: SectionId; tab?: IgnitionRetractionTab; close: () => void; children: ReactNode }) {
  const setActiveSection = useUIStore((s) => s.setActiveSection);
  return (
    <button
      type="button"
      data-help={`page:${section}`}
      className="min-h-[28px] text-ui-sm text-accent underline underline-offset-2"
      onClick={() => { if (tab) useTransitionTab.getState().setTab(tab); setActiveSection(section); close(); }}
    >
      {children}
    </button>
  );
}

const PARTS = [['baseColor', 'Blade'], ['clashColor', 'Clash'], ['lockupColor', 'Lockup'], ['blastColor', 'Blast']] as const;

function ColorPart() {
  const config = useBladeStore((s) => s.config);
  const setColor = useBladeStore((s) => s.setColor);
  const updateConfig = useBladeStore((s) => s.updateConfig);
  const channel = useUIStore((s) => s.activeColorChannel);
  const setChannel = useUIStore((s) => s.setActiveColorChannel);
  const second = secondColor(config);
  const known = PARTS.some(([id]) => id === channel) ? channel : 'baseColor';
  const now = (config as unknown as Record<string, RGB>)[known] ?? config.baseColor;
  return (
    <Part
      name="Color"
      section="color"
      help="quick-color"
      title="Every color of this blade"
      value={second ? `${colorNameOf(config.baseColor)} and ${colorNameOf(second.color).toLowerCase()}` : colorNameOf(config.baseColor)}
      picture={
        <span aria-hidden="true" className="flex shrink-0 overflow-hidden rounded-full border border-white/20">
          <span className="h-5 w-5" style={{ background: toCss(config.baseColor) }} />
          {second && <span className="h-5 w-2.5" style={{ background: toCss(second.color) }} />}
        </span>
      }
    >
      {(close) => (
        <div className="space-y-3">
          <div role="group" aria-label="Which color" className="grid grid-cols-4 gap-1">
            {PARTS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={known === id}
                data-help="color-channel"
                onClick={() => setChannel(id)}
                className={`flex min-h-[28px] items-center justify-center gap-1.5 rounded-interactive border px-1 text-ui-sm ${known === id ? 'border-accent-border bg-accent-dim text-accent' : 'border-border-subtle text-text-secondary hover:text-text-primary'}`}
              >
                <span aria-hidden="true" className="h-3 w-3 rounded-full border border-white/20" style={{ background: toCss((config as unknown as Record<string, RGB>)[id] ?? config.baseColor) }} />
                {label}
              </button>
            ))}
          </div>
          <QuickColorChips custom={false} />
          <label className="flex min-h-[28px] items-center gap-2 text-ui-sm text-text-secondary">
            <input type="color" data-help="quick-color" value={toHex(now)} onChange={(e) => setColor(known, fromHex(e.target.value))} className="h-7 w-10 cursor-pointer rounded border border-border-subtle bg-transparent" />
            Any other color
          </label>
          {second && known === 'baseColor' && (
            <label className="flex min-h-[28px] items-center gap-2 text-ui-sm text-text-secondary">
              <input type="color" data-help="second-color" value={toHex(second.color)} onChange={(e) => updateConfig({ [second.key]: fromHex(e.target.value) })} className="h-7 w-10 cursor-pointer rounded border border-border-subtle bg-transparent" />
              {second.when}
            </label>
          )}
          <PageLink section="color" close={close}>Everything about color</PageLink>
        </div>
      )}
    </Part>
  );
}

function StylePart() {
  const style = useBladeStore((s) => s.config.style);
  return (
    <Part name="Style" section="blade-style" help="page:blade-style" title="All styles, and the sliders of this one" width={600} value={<span data-about={aboutKey('style', style)}>{styleName(style)}</span>}>
      {(close) => (
        <div className="space-y-2">
          <PageLink section="blade-style" close={close}>What each style does, and its sliders</PageLink>
          <StyleCards />
        </div>
      )}
    </Part>
  );
}

const TRANSITIONS = {
  ignition: { name: 'Ignition', items: IGNITION_ITEMS, nameOf: ignitionName, time: 'ignitionMs', usual: 300, title: 'How long the blade takes to light up' },
  retraction: { name: 'Retraction', items: RETRACTION_ITEMS, nameOf: retractionName, time: 'retractionMs', usual: 500, title: 'How long the blade takes to go out' },
} as const;

function TransitionPart({ kind }: { kind: 'ignition' | 'retraction' }) {
  const { name, items, nameOf, time, usual, title } = TRANSITIONS[kind];
  const id = useBladeStore((s) => s.config[kind]);
  const ms = useBladeStore((s) => (s.config[time] as number | undefined) ?? usual);
  const pick = useBladeStore((s) => (kind === 'ignition' ? s.setIgnition : s.setRetraction));
  const updateConfig = useBladeStore((s) => s.updateConfig);
  return (
    <Part name={name} section="ignition-retraction" tab={kind} help={`quick-${kind}`} title={`Every ${kind}, and how to build your own`} width={600} value={<span data-about={aboutKey(kind, id)}>{nameOf(id)}, {ms} ms</span>}>
      {(close) => (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <div className="min-w-[260px] flex-1">
              <TimeField name={`${name} time`} ms={ms} onChange={(next) => updateConfig({ [time]: next })} onDone={() => showTransition(kind)} title={title} />
            </div>
            <PageLink section="ignition-retraction" tab={kind} close={close}>Build your own</PageLink>
          </div>
          <MiniGalleryPicker items={items} activeId={id} columns={4} ariaLabel={name} onSelect={(next) => { pick(next); showTransition(kind); }} />
        </div>
      )}
    </Part>
  );
}

const TUNING = PARAM_GROUPS.flatMap((g) => g.params);

function TuningPart() {
  const changed = useBladeStore((s) => changedParams(TUNING, s.config));
  return (
    <Part name="Fine tuning" section="fine-tuning" help="page:fine-tuning" title="Sliders that add something to any style" width={400}
      value={changed === 0 ? 'None' : changed === 1 ? '1 slider' : `${changed} sliders`}>
      {(close) => <QuickSliders onLeave={close} />}
    </Part>
  );
}

export function DesignStrip({ className = 'border-b bg-bg-secondary' }: { className?: string }) {
  const driven = useBladeStore((s) => Boolean(s.config.importedRawCode));
  const proffie = useBoardProfile().boardId.startsWith('proffie');
  // Code drives the blade, so these would do nothing.
  if (driven) return <DesignSourceBar />;
  return (
    <div role="toolbar" aria-label="This blade" className={`flex shrink-0 items-center gap-1 border-border-subtle px-2 py-1 ${className}`}>
      <ColorPart />
      {/* The other boards have styles and ignitions of their own, on their pages. */}
      {proffie && (
        <>
          <StylePart />
          <TransitionPart kind="ignition" />
          <TransitionPart kind="retraction" />
          <TuningPart />
        </>
      )}
      <button
        type="button"
        onClick={() => surpriseMe()}
        title="Make a new random blade. Undo brings the last one back."
        data-help="surprise"
        className="ml-1 min-h-[32px] shrink-0 whitespace-nowrap rounded-l-interactive border border-accent-border bg-accent-dim px-3 text-ui-sm font-medium text-accent transition-colors hover:border-accent"
      >
        Surprise Me
      </button>
      <Popover
        label="Surprise Me"
        help="randomizer"
        title="Pick a theme, keep parts of this blade, or see six at once"
        width={420}
        wrapperClassName="!flex-none"
        className="min-h-[32px] rounded-r-interactive border border-l-0 border-accent-border bg-accent-dim px-2 text-ui-sm text-accent transition-colors hover:border-accent"
        button={<><span className="sr-only">Surprise Me options</span><span aria-hidden="true">▾</span></>}
      >
        <Randomizer />
      </Popover>
    </div>
  );
}
