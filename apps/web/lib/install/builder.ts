// The builder (services/builder) turns a config.h into software for the saber.
// Without one the app shows how to do that yourself.

import { FIRMWARE_MAX_BYTES } from '@/lib/webusb';

const URL_OF_BUILDER =
  process.env.NEXT_PUBLIC_BUILDER_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4410' : '');

export type BuildTrouble =
  /** Nobody there. */
  | 'unreachable'
  | 'busy'
  | 'too-slow'
  /** More presets than fit on the board. */
  | 'too-big'
  /** Something in the file that the builder doesn't take. */
  | 'not-allowed'
  | 'compile'
  | 'broken';

export class BuildProblem extends Error {
  constructor(readonly trouble: BuildTrouble, readonly lines: readonly string[] = []) {
    super(trouble);
    this.name = 'BuildProblem';
  }
}

/** Whether a builder answers. It may need a few seconds to wake up. */
export async function builderReady(): Promise<boolean> {
  if (!URL_OF_BUILDER) return false;
  try {
    return (await fetch(URL_OF_BUILDER, { signal: AbortSignal.timeout(10_000) })).ok;
  } catch {
    return false;
  }
}

const TROUBLES: readonly BuildTrouble[] = ['busy', 'too-slow', 'too-big', 'not-allowed', 'compile'];

/** ProffieOS.ino.dfu for this config.h. */
export async function buildSoftware(configH: string): Promise<Uint8Array> {
  let answer: Response;
  try {
    answer = await fetch(`${URL_OF_BUILDER}/build`, {
      method: 'POST',
      body: configH,
      headers: { 'Content-Type': 'text/plain' },
      // Others may be ahead of us, at about 20 seconds each.
      signal: AbortSignal.timeout(300_000),
    });
  } catch {
    throw new BuildProblem('unreachable');
  }
  if (answer.ok) {
    const software = new Uint8Array(await answer.arrayBuffer());
    if (software.byteLength === 0 || software.byteLength > FIRMWARE_MAX_BYTES) throw new BuildProblem('broken');
    return software;
  }
  const said = (await answer.json().catch(() => ({}))) as { problem?: BuildTrouble; lines?: string[]; why?: string };
  const trouble = TROUBLES.find((t) => t === said.problem) ?? 'broken';
  throw new BuildProblem(trouble, said.lines ?? (said.why ? [said.why] : []));
}

/**
 * The build times written in a piece of software, in the words the saber uses
 * when asked. ProffieOS holds one; a copy of a whole chip can hold leftovers of
 * an older one too.
 */
export function buildTimes(software: Uint8Array): string[] {
  const text = new TextDecoder('latin1').decode(software);
  return [...new Set(text.match(/(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) [ 1-3]\d 20\d\d \d\d:\d\d:\d\d/g) ?? [])];
}
