// ─── Routing: what the editor offers, taken from what the export can do ───

import { BUILT_IN_MODULATORS, type BindingCombinator, type SerializedBinding } from '@kyberstation/engine';
import { ROUTE_EVENTS, ROUTE_SOURCES, whyNotLive } from '@kyberstation/codegen';

/**
 * Sources by kind. `preon` is missing on purpose: the blade is still dark
 * then, so a route from it would never show.
 */
export const SOURCE_GROUPS: ReadonlyArray<{ id: string; label: string; modulatorIds: readonly string[] }> = [
  { id: 'motion', label: 'Motion', modulatorIds: ['swing', 'angle', 'twist'] },
  { id: 'audio', label: 'Audio', modulatorIds: ['sound'] },
  { id: 'power', label: 'Power and time', modulatorIds: ['battery', 'time'] },
  { id: 'state', label: 'Effects', modulatorIds: ['clash', 'lockup', 'ignition', 'retraction'] },
  { id: 'button', label: 'Buttons', modulatorIds: ['aux-click', 'aux-double-click', 'aux-hold'] },
  {
    id: 'gesture',
    label: 'Gestures',
    modulatorIds: ['gesture-swing', 'gesture-twist', 'gesture-stab', 'gesture-shake', 'gesture-clash'],
  },
];

/** Signals that only exist as an event, offered next to the button sources. */
export const EVENT_ONLY_SOURCES = ['triple-click', 'long-press'] as const;

const EVENT_PREFIX = 'event:';

/** One value for a source dropdown: a source, or an event of its own. */
export function sourceKeyOf({ source, triggerEvent }: Pick<SerializedBinding, 'source' | 'triggerEvent'>): string {
  const event = triggerEvent === undefined ? undefined : ROUTE_EVENTS[triggerEvent];
  if (!event) return source ?? '';
  // Many events are the same signal as a source.
  const same = Object.keys(ROUTE_SOURCES).find((id) => ROUTE_SOURCES[id] === event);
  return same ?? `${EVENT_PREFIX}${triggerEvent}`;
}

export function fromSourceKey(key: string): { source: string; triggerEvent: string | undefined } {
  return key.startsWith(EVENT_PREFIX)
    ? { source: 'aux-click', triggerEvent: key.slice(EVENT_PREFIX.length) }
    : { source: key, triggerEvent: undefined };
}

export const eventKey = (event: string) => `${EVENT_PREFIX}${event}`;

const entryOf = (key: string) =>
  key.startsWith(EVENT_PREFIX) ? ROUTE_EVENTS[key.slice(EVENT_PREFIX.length)] : ROUTE_SOURCES[key];

export const sourceName = (key: string): string =>
  entryOf(key)?.name ?? BUILT_IN_MODULATORS.find((m) => (m.id as string) === key)?.displayName ?? key;

/** What has to happen on the saber, in a sentence. */
export const sourceSays = (key: string): string => entryOf(key)?.says ?? '';

export function sourceColor(source: string | null): string {
  if (source === null) return 'rgb(var(--status-magenta))';
  return BUILT_IN_MODULATORS.find((m) => (m.id as string) === source)?.colorVar ?? 'rgb(var(--text-muted))';
}

export const isFormula = (binding: SerializedBinding) => binding.source === null && binding.expression !== null;

/** Name of whatever drives a route, for lists and headers. */
export const driverName = (binding: SerializedBinding): string =>
  isFormula(binding) ? 'Formula' : sourceName(sourceKeyOf(binding));

export const COMBINE_MODES: ReadonlyArray<{ id: BindingCombinator; label: string; says: string }> = [
  { id: 'add', label: 'Add', says: 'Pushes the slider up from where it is.' },
  { id: 'replace', label: 'Replace', says: 'Ignores the slider and follows the source.' },
  { id: 'multiply', label: 'Multiply', says: 'Scales the slider down when the source is low. A slider at 0 stays at 0.' },
  { id: 'min', label: 'Lower of the two', says: 'Uses the slider or the source, whichever is lower.' },
  { id: 'max', label: 'Higher of the two', says: 'Uses the slider or the source, whichever is higher.' },
];

/** Why a slider can't take a route, or null when it can. */
export const whyNoRoute = whyNotLive;

export function newBindingId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `b-${Date.now().toString(36)}-${Math.floor(Math.random() * 1_000_000).toString(36)}`;
}
