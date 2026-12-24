import { playIgnition, playRetraction } from '@/lib/audioEngineSingleton';
import { useBladeStore } from '@/stores/bladeStore';

/** How long the blade stays dark before it lights up again. */
const DARK_MS = 500;

let relight: ReturnType<typeof setTimeout> | undefined;

/** Plays a way to light up or go out, and leaves the blade on. */
export function showTransition(what: 'ignition' | 'retraction') {
  clearTimeout(relight);
  const { playTransition, config } = useBladeStore.getState();
  playTransition(what);
  if (what === 'ignition') return playIgnition();
  playRetraction();
  relight = setTimeout(() => {
    // Someone may have lit it already.
    if (!useBladeStore.getState().isOn) showTransition('ignition');
  }, (config.retractionMs ?? 500) + DARK_MS);
}
