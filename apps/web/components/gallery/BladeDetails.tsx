'use client';

import { useCallback, useState, type ReactNode } from 'react';
import { airOf } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import type { Preset } from '@kyberstation/presets';
import { SwingPhoto } from '@/components/air/SwingPhoto';
import { OnSaberButton } from '@/components/shared/OnSaberButton';
import { EraBadge, FactionBadge } from '@/components/shared/StatusSignal';
import { writesInTheAir } from '@/lib/air/photo';
import { editorShareUrl } from '@/lib/basePath';
import { ignitionName, retractionName, styleOf } from '@/lib/designNames';
import { onScreen, toCss, toHex } from '@/lib/ledColor';
import { readableOn } from '@/lib/readableOn';
import { encodeGlyphFromConfig } from '@/lib/sharePack/kyberGlyph';
import { TryOutButtons, TryOutSaber, type useBladeTryOut } from './BladeTryOut';
import { BladeFit } from './BladeFit';
import { FavoriteButton } from './FavoriteButton';
import { ERA_NAMES, FACTION_NAMES, SOURCE_NAMES, presetContinuity } from './galleryAB.types';
import { SourceBadge } from './SourceBadge';

type BladeTryOut = ReturnType<typeof useBladeTryOut>;

const GALLERY_BUTTON = 'inline-flex min-h-9 items-center gap-1.5 rounded border px-3 text-ui-sm transition-colors phone:min-h-11';
export const GALLERY_PLAIN = `${GALLERY_BUTTON} border-border-light text-text-secondary hover:border-accent-border hover:text-text-primary`;
export const GALLERY_MAIN = `${GALLERY_BUTTON} border-transparent bg-accent font-semibold text-bg-deep hover:bg-accent/90`;

/** The saber, lit in its own color. */
export function BladeHero({ preset, tryOut, className }: { preset: Preset; tryOut: BladeTryOut; className: string }) {
  return (
    <div className={`relative flex shrink-0 items-center justify-center px-6 ${className}`}>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 50% 60% at center, ${toCss(preset.config.baseColor)} 0%, transparent 70%)`,
          opacity: 0.18,
          filter: 'blur(28px)',
        }}
      />
      <TryOutSaber tryOut={tryOut} label={`${preset.name} blade preview`} />
    </div>
  );
}

/** What a blade of the gallery is called, whether it fits your saber, its effects to try, and its settings in short. */
export function BladeDetails({ preset, tryOut, titleId, actions }: {
  preset: Preset;
  tryOut: BladeTryOut;
  titleId?: string;
  /** Next to the name, or nothing where they have a place of their own. */
  actions?: ReactNode;
}) {
  const config = preset.config as BladeConfig;
  const continuity = presetContinuity(preset);
  const legends = continuity === 'legends';
  const seen = onScreen(config.baseColor);
  return (
    <>
      <header className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <div className="min-w-[200px] flex-1 space-y-2">
          <h2 id={titleId} className="text-2xl font-semibold leading-tight text-text-primary" data-testid="gallery-detail-name">
            {preset.name}
          </h2>
          {preset.character !== preset.name && <p className="text-ui-sm text-text-muted">{preset.character}</p>}
          <div className="flex flex-wrap items-center gap-3 text-ui-xs" aria-label="Preset metadata badges">
            <EraBadge era={preset.era} legends={legends} size="md">{legends ? 'Legends' : ERA_NAMES[preset.era]}</EraBadge>
            <FactionBadge faction={preset.affiliation} size="md">{FACTION_NAMES[preset.affiliation]}</FactionBadge>
            <SourceBadge preset={preset} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-ui-xs text-text-secondary">
            <FavoriteButton preset={preset} className="phone:h-11 phone:w-11" />
            <OnSaberButton name={preset.name} config={config} source={{ type: 'builtin', presetId: preset.id }} className="phone:h-11 phone:w-11" />
          </div>
        </div>
        {actions}
      </header>

      <BladeFit config={config} />

      {writesInTheAir(config) && <SwingPhoto config={config} air={airOf(config)} className="max-w-md" />}
      <TryOutButtons tryOut={tryOut} />

      {preset.description && (
        <p className="max-w-prose text-ui-sm leading-relaxed text-text-secondary" data-testid="gallery-detail-description">
          {preset.description}
        </p>
      )}

      <section className="grid max-w-md grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-x-6 gap-y-1" aria-label="The design in short">
        <Fact label="Style" value={styleOf(config)} />
        <Fact label="Detail" value={preset.tier === 'base' ? 'Simple' : 'Fully tuned'} />
        <Fact label="Source" value={SOURCE_NAMES[continuity]} />
        <Fact label="LEDs" value={String(config.ledCount)} />
        <Fact label="Ignition" value={ignitionName(config.ignition)} />
        <Fact label="Retraction" value={retractionName(config.retraction)} />
        <Fact label="Turns on in" value={`${config.ignitionMs} ms`} />
        <Fact label="Turns off in" value={`${config.retractionMs} ms`} />
        <Fact label="Shimmer" value={`${Math.round(config.shimmer * 100)}%`} />
        <Fact
          label="Color"
          value={toHex(config.baseColor).toUpperCase()}
          color={`rgb(${readableOn('5 5 8', `${seen.r} ${seen.g} ${seen.b}`, 4.5).split(' ').join(', ')})`}
        />
      </section>

      {(preset.hiltNotes || preset.topologyNotes) && (
        <section className="max-w-prose space-y-2 text-ui-xs text-text-muted">
          {preset.hiltNotes && <p><b className="mr-2 font-medium text-text-secondary">Hilt</b>{preset.hiltNotes}</p>}
          {preset.topologyNotes && <p><b className="mr-2 font-medium text-text-secondary">Blades</b>{preset.topologyNotes}</p>}
        </section>
      )}
    </>
  );
}

function Fact({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border-subtle py-1 text-ui-xs">
      <span className="shrink-0 text-text-muted">{label}</span>
      <span className="truncate tabular-nums text-text-primary" style={color ? { color } : undefined} title={value}>{value}</span>
    </div>
  );
}

/** Copies a link that opens this blade in the editor. */
export function CopyLinkButton({ config }: { config: BladeConfig }) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle');
  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(editorShareUrl(encodeGlyphFromConfig(config)));
      setState('copied');
    } catch {
      setState('error');
    }
    setTimeout(() => setState('idle'), 2000);
  }, [config]);
  return (
    <button type="button" onClick={copy} title="Copy a link to this preset" aria-label="Copy share link" className={GALLERY_PLAIN}>
      <span aria-live="polite">{state === 'copied' ? '✓ Copied' : state === 'error' ? 'Could not copy' : 'Copy link'}</span>
    </button>
  );
}
