import { memo, useState, type ReactNode } from 'react';
import type { BladeConfig, RGB } from '@kyberstation/engine';
import { aboutKey } from '@/lib/about';
import type { HelpTopicId } from '@/lib/help/topics';
import { fromHex, toHex } from '@/lib/ledColor';
import { sameColor } from '@/lib/simple/design';
import type { Turn } from '@/lib/simple/film';
import { COLORS } from '@/lib/simple/looks';
import { LookThumb } from './LookThumb';
import { TurnThumb } from './TurnThumb';
import styles from './SimpleEditor.module.css';

interface CardProps {
  name: string;
  about?: string;
  config: BladeConfig;
  selected: boolean;
  onPick: (config: BladeConfig) => void;
}

/** One look, with its picture. */
export const Card = memo(function Card({ name, about, config, selected, onPick }: CardProps) {
  return (
    <button type="button" className={styles.card} aria-pressed={selected} onClick={() => onPick(config)}>
      <LookThumb config={config} />
      <b>{name}</b>
      {about && <span>{about}</span>}
    </button>
  );
});

/** `help` is a topic of lib/help/topics.ts, for the choices that don't explain themselves. */
export function Group({ title, help, as = 'row', children }: { title: string; help: HelpTopicId; as?: 'row' | 'cards' | 'line'; children: ReactNode }) {
  return (
    <div className={`${styles.group} ${as === 'line' ? styles.line : ''}`} role="group" aria-label={title} data-help={help}>
      <h3>{title}</h3>
      <div className={as === 'cards' ? styles.cards : styles.row}>{children}</div>
    </div>
  );
}

interface ChoiceProps {
  name: string;
  about?: string;
  selected: boolean;
  onPick: () => void;
}

export function Choice({ name, about, selected, onPick }: ChoiceProps) {
  return (
    <button type="button" className={styles.choice} aria-pressed={selected} onClick={onPick}>
      <b>{name}</b>
      {about && <span>{about}</span>}
    </button>
  );
}

interface TurnCardProps {
  turn: Turn;
  id: string;
  name: string;
  about: string;
  color: RGB;
  selected: boolean;
  onPick: (id: string) => void;
}

/** One way to light up or go out, with a small blade that does it. */
export function TurnCard({ turn, id, name, about, color, selected, onPick }: TurnCardProps) {
  const [pointed, setPointed] = useState(false);
  return (
    <button
      type="button"
      className={styles.card}
      aria-pressed={selected}
      data-about={aboutKey(turn, id)}
      data-about-name={name}
      onClick={() => onPick(id)}
      onPointerEnter={(e) => setPointed(e.pointerType === 'mouse')}
      onPointerLeave={() => setPointed(false)}
      onKeyUp={() => setPointed(true)}
      onBlur={() => setPointed(false)}
    >
      <TurnThumb turn={turn} id={id} color={color} pointed={pointed} />
      <b>{name}</b>
      <span>{about}</span>
    </button>
  );
}

/** Ready-made colors, and any other. */
export function ColorPick({ value, onPick }: { value: RGB; onPick: (color: RGB) => void }) {
  return (
    <>
      {COLORS.map(({ name, color }) => (
        <button
          key={name}
          type="button"
          title={name}
          aria-label={name}
          aria-pressed={sameColor(value, color)}
          className={styles.swatch}
          style={{ backgroundColor: toHex(color) }}
          onClick={() => onPick(color)}
        />
      ))}
      <label className={styles.any}>
        Any color
        <input type="color" value={toHex(value)} onChange={(e) => onPick(fromHex(e.target.value))} />
      </label>
    </>
  );
}
