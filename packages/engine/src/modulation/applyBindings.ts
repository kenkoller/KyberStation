// ─── Modulation — Binding Application (v1.1 / Friday v1.0 Preview) ───
//
// Pure function that walks an ordered list of `ModulationBinding`s,
// resolves each to a driver value, composes it with the static
// parameter value using the requested combinator, clamps and
// sanitizes, and writes the result into a new `BladeConfig` object.
//
// Semantics follow `docs/MODULATION_ROUTING_V1.1.md` §6 (evaluation
// order + composition + clamping/sanitization).
//
// Zero DOM / React dependencies per CLAUDE.md Architecture Principle #2.

import type { BladeConfig } from '../types.js';
import { evaluate } from './evaluator.js';
import { EVENT_MODULATOR_DECAY } from './registry.js';
import type {
  BindingCombinator,
  EvalContext,
  ModulationBinding,
  ModulatorId,
  ParameterPath,
} from './types.js';

// ─── Public types ───────────────────────────────────────────────────

/**
 * Per-parameter clamp metadata. Sourced from the UI's `parameterGroups`
 * registry (Agent C's deliverable); the engine is agnostic to where
 * this map comes from — it just consumes it.
 */
export interface ParameterClampRange {
  readonly min: number;
  readonly max: number;
  readonly default: number;
}

export type ParameterClampRanges = ReadonlyMap<ParameterPath, ParameterClampRange>;

// ─── Utilities ──────────────────────────────────────────────────────

/**
 * Read a dotted-path leaf from a `BladeConfig`. Returns `undefined` if
 * any intermediate segment is missing or non-object. Coerces to
 * `number` when possible; non-numeric leaves are returned as `NaN` so
 * downstream sanitization picks them up uniformly.
 */
function readPath(config: BladeConfig, path: ParameterPath): number {
  const segments = path.split('.');
  let cursor: unknown = config;
  for (const seg of segments) {
    if (cursor == null || typeof cursor !== 'object') {
      return NaN;
    }
    cursor = (cursor as Record<string, unknown>)[seg];
  }
  if (typeof cursor !== 'number') return NaN;
  return cursor;
}

/**
 * Return a new object with the dotted-path leaf replaced by `value`.
 * Intermediate objects are shallow-cloned as we descend so the original
 * `config` is never mutated. Missing intermediate segments abort the
 * write and return the original config unchanged — the binding is
 * silently dropped (matches the design doc §3.3 "enum-valued fields
 * silently dropped" pattern).
 */
function writePath(
  config: BladeConfig,
  path: ParameterPath,
  value: number,
): BladeConfig {
  const segments = path.split('.');
  if (segments.length === 0) return config;

  // Walk down, shallow-cloning each intermediate level. If at any
  // point we hit a non-object, bail and return the original — the
  // binding's target doesn't exist on this config shape.
  const rootClone: Record<string, unknown> = { ...(config as Record<string, unknown>) };
  let cursor: Record<string, unknown> = rootClone;
  for (let i = 0; i < segments.length - 1; i++) {
    const seg = segments[i]!;
    const next = cursor[seg];
    if (next == null || typeof next !== 'object' || Array.isArray(next)) {
      // Non-object mid-path: the path target doesn't exist — drop the write.
      return config;
    }
    const clone = { ...(next as Record<string, unknown>) };
    cursor[seg] = clone;
    cursor = clone;
  }
  cursor[segments[segments.length - 1]!] = value;

  return rootClone as BladeConfig;
}

/**
 * Compose the static + driver pair under the requested combinator.
 * See design doc §6.2 for the multi-binding composition rules.
 */
function combine(
  staticValue: number,
  driverValue: number,
  combinator: BindingCombinator,
): number {
  switch (combinator) {
    case 'replace':
      return driverValue;
    case 'add':
      return staticValue + driverValue;
    case 'multiply':
      return staticValue * driverValue;
    case 'min':
      return Math.min(staticValue, driverValue);
    case 'max':
      return Math.max(staticValue, driverValue);
    default: {
      // Exhaustiveness check — TS will complain if a new combinator
      // is added without extending this switch.
      const _exhaustive: never = combinator;
      return staticValue + (_exhaustive as unknown as number);
    }
  }
}

/**
 * Sanitize a candidate value against the parameter's declared range.
 *
 * Rules per design doc §6.3:
 *
 *   - NaN           → parameter `default`
 *   - +Infinity     → parameter `max`
 *   - -Infinity     → parameter `min`
 *   - otherwise     → clamp(value, min, max)
 */
function sanitize(
  candidate: number,
  clampRange: ParameterClampRange | undefined,
): number {
  // If the UI hasn't declared a range for this parameter, fall back
  // to a permissive pass-through. This matches the Friday v1.0
  // preview posture: unknown params don't crash the render loop.
  if (!clampRange) {
    if (Number.isNaN(candidate)) return 0;
    if (candidate === Number.POSITIVE_INFINITY) return Number.MAX_VALUE;
    if (candidate === Number.NEGATIVE_INFINITY) return -Number.MAX_VALUE;
    return candidate;
  }

  if (Number.isNaN(candidate)) return clampRange.default;
  if (candidate === Number.POSITIVE_INFINITY) return clampRange.max;
  if (candidate === Number.NEGATIVE_INFINITY) return clampRange.min;

  if (candidate < clampRange.min) return clampRange.min;
  if (candidate > clampRange.max) return clampRange.max;
  return candidate;
}

/**
 * Wave 8 — validate a binding's optional `triggerEvent` field.
 *
 * Returns `true` when the binding is either:
 *   - Without `triggerEvent` set (legacy / continuous binding), or
 *   - With `triggerEvent` set AND `source` is one of the 8 aux/gesture
 *     event modulators (i.e. its ID is a key in `EVENT_MODULATOR_DECAY`).
 *
 * Returns `false` for the rejection case:
 *   - `triggerEvent` set, but `source` is null (expression binding) OR
 *     `source` is a continuous modulator like `swing` or `sound`.
 *
 * Rationale: a binding that says "fire on the click button event" only
 * makes sense if the source modulator carries the event's latched
 * envelope (i.e. one of the 8 aux/gesture event modulators in the
 * registry). Pairing `triggerEvent` with `swing` or `sound` would be
 * a UI authoring error — silently dropping the binding rather than
 * crashing the render loop matches the existing §3.3 "enum-valued
 * fields silently dropped" pattern in this file.
 *
 * Expression bindings (source: null) are also rejected because
 * `triggerEvent` couples to the event modulator's latch+decay
 * envelope, which doesn't have a meaningful expression equivalent.
 * If a future use case wants `triggerEvent` + expression, that's a
 * follow-up extension; for Wave 8 v1, the simple coupling is enough.
 */
function isValidTriggerEventBinding(binding: ModulationBinding): boolean {
  if (binding.triggerEvent === undefined) {
    // Legacy / continuous binding — no extra validation needed. The
    // source-XOR-expression invariant is enforced by other parts of
    // the pipeline (typegen + UI).
    return true;
  }
  if (binding.source === null) {
    // triggerEvent set but no source modulator. Rejected.
    return false;
  }
  // triggerEvent + source: source must be one of the 8 aux/gesture
  // event modulators. The registry is the source of truth.
  return EVENT_MODULATOR_DECAY[binding.source as string] !== undefined;
}

/**
 * What a source puts out as a route: 0 to 1, like the exported code
 * (`ROUTE_SOURCES` in codegen).
 */
function asDriver(source: string, raw: number): number {
  switch (source) {
    // Straight down to straight up.
    case 'angle':
      return (raw + 1) / 2;
    // Full at a quarter turn either way, back to nothing at half a turn.
    case 'twist':
      return 1 - Math.abs(1 - 2 * (Math.abs(raw) % 1));
    // A slow rise and fall, ten seconds each round.
    case 'time':
      return (1 - Math.cos((raw * 2 * Math.PI) / 10000)) / 2;
    default:
      return raw;
  }
}

/** In a formula, twist is how far the hilt is turned, whichever way. */
function forFormula(ctx: EvalContext): EvalContext {
  const twist = ctx.modulators.get('twist' as ModulatorId);
  if (!twist || twist > 0) return ctx;
  return { ...ctx, modulators: new Map(ctx.modulators).set('twist' as ModulatorId, -twist) };
}

/**
 * Resolve a binding's driver value.
 *
 * Simple-route bindings read the modulator value directly from the
 * context's pre-sampled map. Expression bindings delegate to the
 * tree-walk evaluator (`./evaluator.ts`). Ill-formed bindings (both
 * `source` and `expression` null) resolve to 0 — a visible no-op
 * rather than a crash.
 */
function resolveDriver(binding: ModulationBinding, ctx: EvalContext): number {
  if (binding.source !== null) {
    return asDriver(binding.source as string, ctx.modulators.get(binding.source) ?? 0);
  }

  if (binding.expression !== null) {
    // Math expression — tree-walk evaluate. Missing modulator IDs
    // inside the expression evaluate to 0 (design doc §4.4).
    // NaN / Infinity propagate; `sanitize` below cleans up against
    // the parameter's declared range.
    return evaluate(binding.expression, forFormula(ctx));
  }

  // Neither set — ill-formed binding.
  return 0;
}

// ─── Public API ─────────────────────────────────────────────────────

/**
 * Apply an ordered list of `ModulationBinding`s to a `BladeConfig`,
 * returning a new config. Pure — `config` is not mutated.
 *
 * Rules:
 *   - Bindings are walked in array order.
 *   - `bypassed === true` bindings are skipped.
 *   - The driver value is `resolveDriver(binding) * binding.amount`
 *     (wet/dry).
 *   - The combinator composes `staticValue` and the driver.
 *   - The composed value is sanitized: NaN → default, ±Infinity → max/min,
 *     then clamped to `[min, max]` from `parameterClampRanges`.
 *   - If two bindings share a `target`, the second sees the first's
 *     output as its `staticValue` — matches design doc §6.2.
 *
 * @param config                  — the static authoring config
 * @param bindings                — ordered binding list (caller order)
 * @param evalCtx                 — per-frame eval context
 * @param parameterClampRanges    — parameter-path → clamp metadata from
 *                                  Agent C's `parameterGroups.ts`
 *                                  registry. Missing entries fall
 *                                  through to permissive sanitization.
 */
export function applyBindings(
  config: BladeConfig,
  bindings: readonly ModulationBinding[],
  evalCtx: EvalContext,
  parameterClampRanges: ParameterClampRanges,
): BladeConfig {
  if (bindings.length === 0) return config;

  let next = config;

  for (const binding of bindings) {
    if (binding.bypassed === true) continue;

    // Wave 8 (button routing) — drop bindings with an invalid
    // triggerEvent / source combination. See `isValidTriggerEventBinding`
    // for the rejection rules. Silently skipped to match the existing
    // §3.3 "enum-valued fields silently dropped" semantics elsewhere
    // in this file.
    if (!isValidTriggerEventBinding(binding)) continue;

    const clampRange = parameterClampRanges.get(binding.target);
    // The caller lists what a route may move. Without a list, everything.
    if (!clampRange && parameterClampRanges.size > 0) continue;

    // `staticValue` comes from the current in-progress accumulator —
    // this is what makes multi-binding composition chain correctly
    // (design doc §6.2).
    const staticValue = readPath(next, binding.target);

    // Resolve + amount-scale the driver.
    const rawDriver = resolveDriver(binding, evalCtx);
    const amount = binding.amount;
    const scaledDriver = rawDriver * amount;

    // Compose. If `staticValue` is NaN (path missing) and combinator
    // isn't `replace`, the result will propagate NaN — which the
    // sanitizer then converts to `default`. That's acceptable as a
    // fallback behavior; the UI should surface invalid targets to the
    // user before they reach this code path.
    //
    // With a known range, both sides count in parts of it, so 100% moves
    // a 0-100 slider as far as a 0-1 one.
    const span = clampRange ? clampRange.max - clampRange.min : 1;
    const floor = clampRange ? clampRange.min : 0;
    const composed =
      floor + span * combine((staticValue - floor) / span, scaledDriver, binding.combinator);

    // Sanitize + clamp.
    const sanitized = sanitize(composed, clampRange);

    next = writePath(next, binding.target, sanitized);
  }

  return next;
}

/**
 * Test-visible helpers. Not re-exported via the modulation barrel.
 */
export const _internal: {
  readonly combine: typeof combine;
  readonly sanitize: typeof sanitize;
  readonly readPath: typeof readPath;
  readonly writePath: typeof writePath;
  readonly resolveDriver: typeof resolveDriver;
  readonly isValidTriggerEventBinding: typeof isValidTriggerEventBinding;
} = {
  combine,
  sanitize,
  readPath,
  writePath,
  resolveDriver,
  isValidTriggerEventBinding,
};
