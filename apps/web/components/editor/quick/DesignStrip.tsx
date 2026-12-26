'use client';

// ─── What the blade is made of, in one row below it ───
//
// Each part says what it is now and opens a small window to change it, without
// leaving the page below. The pages have everything else.

import type { ReactNode } from 'react';
import type { RGB } from '@kyberstation/engine';
import { DesignSourceBar } from '@/components/editor/live-code/DesignSourceBar';
import { Randomizer } from '@/components/editor/Randomizer';
import { surpriseMe } from '@/lib/surprise';
import { QuickSliders } from '@/components/editor/tuning/QuickSliders';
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

const part =
  'flex w-full min-w-0 items-center gap-2 rounded-interactive border border-transparent px-1.5 py-1 text-left wide:px-2.5 transition-colors hover:border-border-light hover:bg-bg-surface aria-expanded:border-accent-border aria-expanded:bg-bg-surface';

/** What a part is called, and what it is now. */
function Now({ name, value, picture }: { name: string; value: ReactNode; picture?: ReactNode }) {
  return (
    <>
      {picture}
      <span className="min-w-0 flex-1">
        <span className="block text-ui-xs leading-tight text-text-muted">{name}</span>
        <span className="block truncate text-ui-sm leading-tight text-text-primary">{value}</span>
      </span>
      <span aria-hidden="true" className="hidden text-ui-xs text-text-muted [@media(min-width:1200px)]:inline">▾</span>
    </>
  );
}

function PageLink({ section, close, children }: { section: SectionId; close: () => void; children: ReactNode }) {
  const setActiveSection = useUIStore((s) => s.setActiveSection);
  return (
    <button
      type="button"
      data-help={`page:${section}`}
      className="min-h-[28px] text-ui-sm text-accent underline underline-offset-2"
      onClick={() => { setActiveSection(section); close(); }}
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
    <Popover
      label="Color"
      help="quick-color"
      title="Change a color"
      className={part}
      button={
        <Now
          name="Color"
          value={second ? `${colorNameOf(config.baseColor)} and ${colorNameOf(second.color).toLowerCase()}` : colorNameOf(config.baseColor)}
          picture={
            <span aria-hidden="true" className="flex shrink-0 overflow-hidden rounded-full border border-white/20">
              <span className="h-5 w-5" style={{ background: toCss(config.baseColor) }} />
              {second && <span className="h-5 w-2.5" style={{ background: toCss(second.color) }} />}
            </span>
          }
        />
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
    </Popover>
  );
}

function StylePart() {
  const style = useBladeStore((s) => s.config.style);
  return (
    <Popover label="Blade style" help="page:blade-style" title="Change the style" about={aboutKey('style', style)} width={600} className={part} button={<Now name="Style" value={styleName(style)} />}>
      {(close) => (
        <div className="space-y-2">
          <PageLink section="blade-style" close={close}>What each style does, and its sliders</PageLink>
          <StyleCards />
        </div>
      )}
    </Popover>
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
    <Popover label={name} help={`quick-${kind}`} title={`Change the ${kind}`} about={aboutKey(kind, id)} width={600} className={part} button={<Now name={name} value={`${nameOf(id)}, ${ms} ms`} />}>
      {(close) => (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <div className="min-w-[260px] flex-1">
              <TimeField name={`${name} time`} ms={ms} onChange={(next) => updateConfig({ [time]: next })} onDone={() => showTransition(kind)} title={title} />
            </div>
            <PageLink section="ignition-retraction" close={close}>Build your own</PageLink>
          </div>
          <MiniGalleryPicker items={items} activeId={id} columns={4} ariaLabel={name} onSelect={(next) => { pick(next); showTransition(kind); }} />
        </div>
      )}
    </Popover>
  );
}

const TUNING = PARAM_GROUPS.flatMap((g) => g.params);

function TuningPart() {
  const changed = useBladeStore((s) => changedParams(TUNING, s.config));
  return (
    <Popover label="Fine tuning" help="page:fine-tuning" title="Sliders that add something to any style" width={400} className={part}
      button={<Now name="Fine tuning" value={changed === 0 ? 'None' : changed === 1 ? '1 slider' : `${changed} sliders`} />}>
      {(close) => <QuickSliders onLeave={close} />}
    </Popover>
  );
}

export function DesignStrip() {
  const driven = useBladeStore((s) => Boolean(s.config.importedRawCode));
  const proffie = useBoardProfile().boardId.startsWith('proffie');
  // Code drives the blade, so these would do nothing.
  if (driven) return <DesignSourceBar />;
  return (
    <div role="toolbar" aria-label="This blade" className="flex shrink-0 items-center gap-1 border-b border-border-subtle bg-bg-secondary px-2 py-1 [&>div]:min-w-0 [&>div]:flex-1">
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
        className="ml-1 min-h-[32px] shrink-0 rounded-l-interactive border border-accent-border bg-accent-dim px-3 text-ui-sm font-medium text-accent transition-colors hover:border-accent"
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
