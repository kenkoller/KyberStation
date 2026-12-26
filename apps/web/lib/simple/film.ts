import { BladeEngine, LEDArray, type BladeConfig, type RGB } from '@kyberstation/engine';
import { applyDesign, lightUp } from '@/lib/blade/litEngine';
import { playedConfig } from '@/lib/engineRenderMode';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';
import { DEFAULT_CONFIG } from '@/stores/bladeStore';

export type Turn = 'ignition' | 'retraction';

/** Between two pictures of a film. */
export const FILM_STEP_MS = 40;
/** Long enough to see what it does, for the ones without a time of their own. */
const USUAL_MS = 800;
const HOLD_MS = 480;
const KEEP = 60;

export interface Film {
  /** The blade's LEDs, one after the other. */
  pictures: readonly LEDArray[];
  /** The one that says most while nothing moves. */
  still: LEDArray;
}

const made = new Map<string, Film>();

const lightOf = (leds: LEDArray) => leds.buffer.reduce((sum, v) => sum + v, 0);

/** About half lit: neither the start nor the end shows how it got there. */
function mostTelling(pictures: readonly LEDArray[], turn: Turn, moving: number): LEDArray {
  const lit = pictures.map(lightOf);
  const half = Math.max(...lit) * (turn === 'ignition' ? 0.55 : 0.45);
  let best = 0;
  for (let i = 1; i < moving; i++) if (Math.abs(lit[i] - half) < Math.abs(lit[best] - half)) best = i;
  return pictures[best];
}

/**
 * A blade of this color lighting up or going out, from the code the saber
 * would run. Made once, then only drawn, so many of them cost little.
 */
export function filmOf(turn: Turn, id: string, color: RGB): Film {
  const key = `${turn} ${id} ${color.r},${color.g},${color.b}`;
  const ready = made.get(key);
  if (ready) return ready;

  const styles = turn === 'ignition' ? IGNITION_STYLES : RETRACTION_STYLES;
  const ms = styles.find((s) => s.id === id)?.goodMs ?? USUAL_MS;
  const design: BladeConfig = { ...DEFAULT_CONFIG, style: 'stable', shimmer: 0, baseColor: color, [turn]: id, [`${turn}Ms`]: ms };
  const engine = new BladeEngine();
  applyDesign(engine, design);
  const played = playedConfig(design);
  if (turn === 'ignition') engine.ignite();
  else {
    lightUp(engine, design);
    engine.retract();
  }
  const pictures: LEDArray[] = [];
  const moving = Math.ceil(ms / FILM_STEP_MS);
  for (let i = 0; i < moving + HOLD_MS / FILM_STEP_MS; i++) {
    engine.update(FILM_STEP_MS, played);
    const picture = new LEDArray(engine.leds.count);
    picture.copyFrom(engine.leds);
    pictures.push(picture);
  }
  const film = { pictures, still: mostTelling(pictures, turn, moving) };
  if (made.size >= KEEP) made.delete(made.keys().next().value as string);
  made.set(key, film);
  return film;
}
