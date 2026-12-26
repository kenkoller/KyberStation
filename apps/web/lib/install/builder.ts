// Who makes the software for a saber from a config.h: the visitor's own
// browser (browser/), or a builder on the computer (services/builder), which
// is for boards the browser has no files for and for trying things out.
// Without either, the app shows how to do that yourself.

import { FIRMWARE_MAX_BYTES } from '@/lib/webusb';
import { configBoard, type ProffieVersion } from '@/lib/boardMatch';
import { boardsInBrowser, buildInBrowser, prepareBrowser, type BuildWatch } from './browser';
import { BuildProblem, type BuildTrouble } from './buildProblem';

export { BuildProblem, type BuildTrouble } from './buildProblem';

const URL_OF_BUILDER =
  process.env.NEXT_PUBLIC_BUILDER_URL || (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:4410' : '');

const ids = { V2: 'v2', V3: 'v3' } as const;

/** Whether a builder answers. It may need a few seconds to wake up. */
async function builderReady(): Promise<boolean> {
  if (!URL_OF_BUILDER) return false;
  try {
    return (await fetch(URL_OF_BUILDER, { signal: AbortSignal.timeout(10_000) })).ok;
  } catch {
    return false;
  }
}

/** The boards we can make software for, here and now. */
export async function boardsWeBuildFor(): Promise<ProffieVersion[]> {
  const [here, builder] = await Promise.all([boardsInBrowser(), builderReady()]);
  return (['V2', 'V3'] as const).filter((version) => builder || here.includes(ids[version]));
}

/** For somebody who is about to need it: gets the large files early. */
export async function getReadyToBuild(version: ProffieVersion | null): Promise<void> {
  if (version && (await boardsInBrowser()).includes(ids[version])) prepareBrowser(ids[version]);
}

/** What the browser built last, so another try doesn't start all over. */
let last: { configH: string; software: Uint8Array } | null = null;

/** Software for the saber with this config.h. */
export async function buildSoftware(configH: string, watch: BuildWatch = {}): Promise<Uint8Array> {
  const version = configBoard(configH);
  if (!version || !(await boardsInBrowser()).includes(ids[version])) return askBuilder(configH);
  if (last?.configH !== configH) last = { configH, software: await buildInBrowser(ids[version], configH, watch) };
  return last.software;
}

const TROUBLES: readonly BuildTrouble[] = ['busy', 'too-slow', 'too-big', 'not-allowed', 'compile'];

async function askBuilder(configH: string): Promise<Uint8Array> {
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
