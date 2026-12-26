'use client';

import { useCallback, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import type { BladeConfig } from '@kyberstation/engine';
import { chosenLook, editedBlade, EFFECT_LOOKS, waitsInTheDark, type LookEffect } from '@kyberstation/codegen';
import { ALL_PRESETS } from '@kyberstation/presets';
import { DEFAULT_FILTERS, type GalleryFilters } from '@/components/gallery/galleryAB.types';
import { onThisBlade } from '@/lib/blades';
import { surpriseMe } from '@/lib/surprise';
import { colorOf, withLook } from '@/lib/effectLooks';
import { secondColor } from '@/lib/secondColor';
import { showTransition } from '@/lib/showTransition';
import { changesBlade, nameAfterEdit, openLook, showsLook, swingReaction, withSwingReaction, type SwingReaction } from '@/lib/simple/design';
import {
  CLASH_CHOICES, IGNITIONS, RETRACTIONS, RETRACTION_SPEEDS, SHELVES, SHIMMERS, SPEEDS, SWING_CHOICES, type ReactionChoice,
} from '@/lib/simple/looks';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';
import { AirPanel } from '@/components/editor/AirPanel';
import { writesInTheAir } from '@/lib/air/photo';
import { useBladeStore } from '@/stores/bladeStore';
import { linkOpenPreset } from '@/stores/openPresetStore';
import { useUserPresetStore } from '@/stores/userPresetStore';
import { GalleryPanel } from './GalleryPanel';
import { Card, Choice, ColorPick, Group, TurnCard } from './parts';
import styles from './SimpleEditor.module.css';

const GALLERY_NAMES = new Set(ALL_PRESETS.flatMap((p) => [p.name, p.config.name ?? p.name]));

/** The choice closest to a design's own value, so one is always marked. */
const nearest = (values: number[], value: number) =>
  values.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a));

/** Changes the open design. A changed film blade no longer has its name. */
function edit(change: Partial<BladeConfig>) {
  const { config, setConfig } = useBladeStore.getState();
  setConfig({ ...config, ...change, name: nameAfterEdit(config.name, GALLERY_NAMES) });
}

// ─── Pick a look ───

interface LookPanelProps {
  replay: () => void;
  /** What the gallery is searched for, or null while it is closed. */
  gallery: GalleryFilters | null;
  onGallery: (next: GalleryFilters | null) => void;
}

export function LookPanel({ replay, gallery, onGallery }: LookPanelProps) {
  const config = useBladeStore((s) => s.config);
  const mine = useUserPresetStore((s) => s.presets);
  const isOpen = useMemo(() => showsLook(config), [config]);
  const pick = useCallback(
    (design: BladeConfig) => {
      const { config: open, loadPreset, setConfig } = useBladeStore.getState();
      const next = onThisBlade(openLook({ config: design }, open), open);
      if (editedBlade(open) > 0) setConfig(next);
      else loadPreset(next);
      replay();
    },
    [replay],
  );

  const pressed = useRef(false);
  const galleryButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!gallery && pressed.current) galleryButton.current?.focus();
  }, [gallery]);

  if (gallery) {
    return (
      <GalleryPanel
        filters={gallery}
        onFilters={onGallery}
        onPick={pick}
        onClose={() => {
          pressed.current = true;
          onGallery(null);
        }}
        takeFocus={pressed.current}
      />
    );
  }

  return (
    <>
      {writesInTheAir(config) && (
        <section className={styles.air} aria-label="What it writes">
          <h3>What it writes</h3>
          <AirPanel simple onChange={edit} />
        </section>
      )}
      <section className={styles.more} aria-label="Gallery">
        <h3>Gallery</h3>
        <button
          ref={galleryButton}
          type="button"
          data-help="browse-gallery"
          className={styles.all}
          onClick={() => {
            pressed.current = true;
            onGallery(DEFAULT_FILTERS);
          }}
        >
          Browse all blades
        </button>
        <button
          type="button"
          data-help="surprise"
          className={`${styles.all} ${styles.surprise}`}
          title="Makes a blade by chance. Undo brings back the one you had"
          onClick={() => {
            surpriseMe();
            replay();
          }}
        >
          Surprise me
        </button>
      </section>
      <div className={styles.shelves}>
        {mine.length > 0 && (
          <section className={styles.shelf} aria-label="My blades" data-help="my-blades">
            <h3>
              My blades <Link href="/gallery#my-blades" title="Back up your blades, or delete some, in the gallery">Manage</Link>
            </h3>
            <div className={styles.cards}>
              {mine.map((p) => (
                <Card key={p.id} name={p.name} config={p.config} selected={isOpen(p)} onPick={(design) => {
                  pick(design);
                  // On another blade it is only a part of the design.
                  if (editedBlade(config) === 0) linkOpenPreset(p.id);
                }} />
              ))}
            </div>
          </section>
        )}
        {SHELVES.map(({ title, looks }) => (
          <section key={title} className={styles.shelf} aria-label={title} data-help="looks">
            <h3>{title}</h3>
            <div className={styles.cards}>
              {looks.map((look) => (
                <Card key={look.name} {...look} selected={isOpen(look)} onPick={pick} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

// ─── Color ───

export function ColorPanel() {
  const config = useBladeStore((s) => s.config);
  const usesColor = useMemo(() => {
    const { r, g, b } = config.baseColor;
    return changesBlade(config, { baseColor: { r: 255 - r, g: 255 - g, b: 255 - b } });
  }, [config]);
  const second = secondColor(config);
  const shimmer = nearest(SHIMMERS.map((s) => s.amount), config.shimmer);
  const shimmers = useMemo(() => changesBlade({ ...config, shimmer: 0 }, { shimmer: 0.25 }), [config]);
  return (
    <>
      {usesColor ? (
        <Group title="Blade color" help="blade-color">
          <ColorPick value={config.baseColor} onPick={(baseColor) => edit({ baseColor })} />
        </Group>
      ) : (
        <p className={styles.note}>This look brings its own colors.</p>
      )}
      {second && (
        <Group title="Second color" help="second-color">
          <ColorPick value={second.color} onPick={(color) => edit({ [second.key]: color })} />
          <p className={styles.note}>{second.when}.</p>
        </Group>
      )}
      {shimmers && (
        <Group title="Shimmer" help="shimmer">
          {SHIMMERS.map(({ name, amount }) => (
            <Choice key={name} name={name} selected={shimmer === amount} onPick={() => edit({ shimmer: amount })} />
          ))}
        </Group>
      )}
    </>
  );
}

// ─── On and off ───

const WHITE = { r: 255, g: 255, b: 255 };

/** One picked in Advanced is offered too, so there is always one marked. */
function withPicked(choices: typeof IGNITIONS, styles: typeof IGNITION_STYLES, picked: string): typeof IGNITIONS {
  const style = choices.some((c) => c.id === picked) ? undefined : styles.find((s) => s.id === picked);
  return style ? [...choices, { id: picked, name: style.label, about: 'Picked in Advanced' }] : choices;
}

export function IgnitionPanel({ replay }: { replay: () => void }) {
  const { baseColor, ignition, retraction, ignitionMs, retractionMs } = useBladeStore((s) => s.config);
  // On a black blade you would see nothing.
  const color = Math.max(baseColor.r, baseColor.g, baseColor.b) < 60 ? WHITE : baseColor;
  const speed = nearest(SPEEDS.map((o) => o.ms), ignitionMs);
  const outSpeed = nearest(RETRACTION_SPEEDS.map((o) => o.ms), retractionMs);

  // Some are over before you see them when they are quick.
  const needs = (styles: typeof IGNITION_STYLES, id: string) => styles.find((s) => s.id === id)?.goodMs ?? 0;
  const pickIgnition = (id: string) => {
    edit({ ignition: id, ignitionMs: Math.max(ignitionMs, needs(IGNITION_STYLES, id)) });
    replay();
  };
  const pickRetraction = (id: string) => {
    edit({ retraction: id, retractionMs: Math.max(retractionMs, needs(RETRACTION_STYLES, id)) });
    showTransition('retraction');
  };

  return (
    <>
      <div className={styles.half}>
        <Group title="How it turns on" help="turn-on" as="cards">
          {withPicked(IGNITIONS, IGNITION_STYLES, ignition).map((way) => (
            <TurnCard key={way.id} {...way} turn="ignition" color={color} selected={ignition === way.id} onPick={pickIgnition} />
          ))}
        </Group>
        <Group title="Speed when it turns on" help="turn-on-speed" as="line">
          {SPEEDS.map(({ name, ms }) => (
            <Choice
              key={name}
              name={name}
              selected={speed === ms}
              onPick={() => {
                edit({ ignitionMs: ms });
                replay();
              }}
            />
          ))}
        </Group>
      </div>
      <div className={styles.half}>
        <Group title="How it turns off" help="turn-off" as="cards">
          {withPicked(RETRACTIONS, RETRACTION_STYLES, retraction).map((way) => (
            <TurnCard key={way.id} {...way} turn="retraction" color={color} selected={retraction === way.id} onPick={pickRetraction} />
          ))}
        </Group>
        <Group title="Speed when it turns off" help="turn-off-speed" as="line">
          {RETRACTION_SPEEDS.map(({ name, ms }) => (
            <Choice
              key={name}
              name={name}
              selected={outSpeed === ms}
              onPick={() => {
                edit({ retractionMs: ms });
                showTransition('retraction');
              }}
            />
          ))}
        </Group>
      </div>
    </>
  );
}

// ─── How it reacts ───

const SWINGS: ReadonlyArray<{ id: SwingReaction; name: string }> = [
  { id: 'none', name: 'As designed' },
  { id: 'brighter', name: 'Gets brighter' },
  { id: 'color', name: 'Changes color' },
];

/** A look picked in Advanced is offered too, so there is always one marked. */
function withChosen(choices: readonly ReactionChoice[], effect: LookEffect, chosen: string | null): readonly ReactionChoice[] {
  if (choices.some((c) => c.id === chosen)) return choices;
  const look = EFFECT_LOOKS[effect].find((l) => l.id === chosen)!;
  return [...choices, { id: look.id, name: look.label, about: 'Picked in Advanced' }];
}

interface ReactPanelProps {
  swing: () => void;
  clash: () => void;
}

export function ReactPanel({ swing, clash }: ReactPanelProps) {
  const config = useBladeStore((s) => s.config);
  const reaction = swingReaction(config);
  const react = (to: SwingReaction, color?: BladeConfig['baseColor']) => {
    const { config: open, setConfig } = useBladeStore.getState();
    setConfig({ ...withSwingReaction(open, to, color), name: nameAfterEdit(open.name, GALLERY_NAMES) });
    if (to !== 'none') swing();
  };
  const swingLook = chosenLook(config, 'swing')?.id ?? null;
  const clashLook = chosenLook(config, 'clash')?.id ?? null;
  const pickLook = (effect: 'swing' | 'clash', id: string | null) => {
    const { config: open, setConfig } = useBladeStore.getState();
    setConfig({ ...withLook(open, effect, id), name: nameAfterEdit(open.name, GALLERY_NAMES) });
    // The preview takes a moment to pick up another look.
    if (effect === 'clash') setTimeout(clash, 100);
    else if (id !== null) setTimeout(swing, 100);
  };
  return (
    <>
      <div className={styles.half}>
        <Group title="When you swing" help="swing-reaction">
          {SWINGS.map(({ id, name }) => (
            <Choice key={id} name={name} selected={reaction === id} onPick={() => react(id)} />
          ))}
        </Group>
        {config.motionSwingColorShift && (
          <Group title="Color at full swing" help="swing-color">
            <ColorPick value={config.motionSwingColorShift} onPick={(color) => react('color', color)} />
          </Group>
        )}
        <Group title="Swing effect" help="swing-effect" as="cards">
          {withChosen(SWING_CHOICES, 'swing', swingLook).map(({ id, name, about }) => (
            <Choice key={name} name={name} about={about} selected={swingLook === id} onPick={() => pickLook('swing', id)} />
          ))}
        </Group>
        {swingLook !== null && (
          <Group title="Color of the swing effect" help="swing-effect-color">
            <ColorPick
              value={colorOf(config, 'swing')}
              onPick={(swingLookColor) => {
                edit({ swingLookColor });
                setTimeout(swing, 100);
              }}
            />
          </Group>
        )}
      </div>
      <div className={styles.half}>
        {waitsInTheDark(config) ? (
          <p>Light painting stays dark until it paints, so a clash shows no flash. It would be in your photo.</p>
        ) : (
          <>
            <Group title="When blades clash" help="clash-effect" as="cards">
              {withChosen(CLASH_CHOICES, 'clash', clashLook).map(({ id, name, about }) => (
                <Choice key={name} name={name} about={about} selected={clashLook === id} onPick={() => pickLook('clash', id)} />
              ))}
            </Group>
            <Group title="Clash color" help="clash-color">
              <ColorPick
                value={config.clashColor}
                onPick={(clashColor) => {
                  edit({ clashColor });
                  clash();
                }}
              />
            </Group>
          </>
        )}
      </div>
    </>
  );
}
