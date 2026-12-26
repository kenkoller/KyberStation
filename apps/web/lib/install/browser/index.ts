// Making software for a saber in the visitor's own browser. Nothing leaves the
// computer, and no server is needed. The work is done by worker.ts.

import { withBasePath } from '@/lib/basePath';
import { BuildProblem } from '../buildProblem';
import { getList, type BoardId } from './pack';
import type { News, Order } from './worker';

const folder = () => new URL(withBasePath('/compiler/'), window.location.href).href;

/** A download that stands still for this long isn't coming anymore. */
const PATIENCE = { download: 60_000, build: 10 * 60_000 };

const canRun = () =>
  typeof Worker !== 'undefined' &&
  typeof WebAssembly !== 'undefined' &&
  typeof DecompressionStream !== 'undefined' &&
  typeof crypto !== 'undefined' && !!crypto.subtle;

/** The boards this browser can make software for. None on a site without the compiler. */
export async function boardsInBrowser(): Promise<BoardId[]> {
  if (!canRun()) return [];
  const list = await getList(folder()).catch(() => null);
  return list ? (Object.keys(list.boards) as BoardId[]) : [];
}

let worker: Worker | null = null;
let orders = 0;
const getWorker = () => (worker ??= new Worker(new URL('./worker.ts', import.meta.url)));
function endWorker(): void {
  worker?.terminate();
  worker = null;
}

/** Starts the download early, for somebody who is about to need it. */
export function prepareBrowser(board: BoardId): void {
  // Nobody waits for this one. If it fails, the build tries again and says so.
  getWorker().postMessage({ id: ++orders, folder: folder(), board, want: 'files' } satisfies Order);
}

export interface BuildWatch {
  /** 0 to 1 while downloading, null while building. */
  onPart?: (part: number | null) => void;
  signal?: AbortSignal;
}

export function buildInBrowser(board: BoardId, configH: string, { onPart, signal }: BuildWatch = {}): Promise<Uint8Array> {
  return new Promise<Uint8Array>((resolve, reject) => {
    const builder = getWorker();
    const id = ++orders;
    let timer: ReturnType<typeof setTimeout>;
    const end = (finish: () => void) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stopped);
      endWorker();
      finish();
    };
    const fail = (...problem: ConstructorParameters<typeof BuildProblem>) => end(() => reject(new BuildProblem(...problem)));
    const wait = (ms: number, trouble: 'unreachable' | 'too-slow') => {
      clearTimeout(timer);
      timer = setTimeout(() => fail(trouble), ms);
    };
    const stopped = () => fail('broken', ['stopped']);
    if (signal?.aborted) return stopped();
    signal?.addEventListener('abort', stopped);
    wait(PATIENCE.download, 'unreachable');
    builder.onmessage = ({ data }: MessageEvent<News>) => {
      if (data.at === 'download') {
        // Ours, or the one that was started early, which ours waits for.
        wait(PATIENCE.download, 'unreachable');
        onPart?.(data.part);
      } else if (data.id !== id) return;
      else if (data.at === 'done') end(() => resolve(data.software));
      else if (data.at === 'trouble') fail(data.trouble, data.lines);
      else {
        wait(PATIENCE.build, 'too-slow');
        onPart?.(null);
      }
    };
    // The browser stops a worker that takes too much memory without a word of why.
    builder.onerror = (e) => fail('broken', [e.message || 'The part that builds stopped.']);
    builder.postMessage({ id, folder: folder(), board, want: 'software', configH } satisfies Order);
  });
}
