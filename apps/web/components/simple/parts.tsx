import { memo, type ReactNode } from 'react';
import type { BladeConfig, RGB } from '@kyberstation/engine';
import type { HelpTopicId } from '@/lib/help/topics';
import { fromHex, toHex } from '@/lib/ledColor';
import { sameColor } from '@/lib/simple/design';
import { COLORS } from '@/lib/simple/looks';
import { LookThumb } from './LookThumb';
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
export function Group({ title, help, children }: { title: string; help: HelpTopicId; children: ReactNode }) {
  return (
    <div className={styles.group} role="group" aria-label={title} data-help={help}>
      <h3>{title}</h3>
      <div className={styles.row}>{children}</div>
    </div>
  );
}

interface ChoiceProps {
  name: string;
  about?: string;
  /** Its key in lib/about.ts, to say more when you point at it. */
  more?: string;
  selected: boolean;
  onPick: () => void;
}

export function Choice({ name, about, more, selected, onPick }: ChoiceProps) {
  return (
    <button type="button" className={styles.choice} aria-pressed={selected} data-about={more} data-about-name={more && name} onClick={onPick}>
      <b>{name}</b>
      {about && <span>{about}</span>}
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
