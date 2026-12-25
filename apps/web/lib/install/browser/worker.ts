// Builds software for a saber in the background, so the page keeps moving. It
// is thrown away after a build, with the gigabyte of memory that takes.

import { makeSoftware, MakeProblem, sha256, sortPack, type MakeTrouble } from './make';
import { forgetOthers, getBuilt, getFiles, getList, keepBuilt, type BoardId } from './pack';
import { run, untar, type Files } from './wasi';

export type Order = { id: number; folder: string; board: BoardId } & ({ want: 'files' } | { want: 'software'; configH: string });

export type News = { id: number } & (
  | { at: 'download'; part: number }
  | { at: 'build' }
  | { at: 'done'; software: Uint8Array }
  | { at: 'trouble'; trouble: MakeTrouble | 'unreachable'; lines: readonly string[] }
);

const tell = (news: News, give: Transferable[] = []) => (self as unknown as Worker).postMessage(news, give);

async function unpack(bytes: Uint8Array): Promise<Files> {
  const stream = new Blob([bytes as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream('gzip'));
  return untar(new Uint8Array(await new Response(stream).arrayBuffer()));
}

/** One order after the other: a build waits for the download that was started before it. */
let last: Promise<void> = Promise.resolve();

async function work(order: Order): Promise<void> {
  const { id, folder, board } = order;
  let files: Uint8Array[];
  let list: Awaited<ReturnType<typeof getList>>;
  try {
    list = await getList(folder);
    const pack = list?.boards[board]?.pack;
    if (!list || !pack) throw new Error(`nothing here for ${board}`);
    const wanted = [list.compiler, list.headers, pack];
    files = await getFiles(folder, wanted, (part) => tell({ id, at: 'download', part }));
    void forgetOthers(folder, [list.compiler, list.headers, ...Object.values(list.boards).map((b) => b.pack)]).catch(() => undefined);
  } catch (err) {
    tell({ id, at: 'trouble', trouble: 'unreachable', lines: [String(err instanceof Error ? err.message : err)] });
    return;
  }
  if (order.want === 'files') return;
  tell({ id, at: 'build' });
  try {
    const { recipe } = list.boards[board]!;
    const key = await sha256(new TextEncoder().encode(JSON.stringify([list.compiler.sha256, list.headers.sha256, list.boards[board], order.configH])));
    let software = await getBuilt(folder, key).catch(() => null);
    if (!software) {
      const [compiler, headers, pack] = files as [Uint8Array, Uint8Array, Uint8Array];
      files = [];
      const kit = {
        compiler: await WebAssembly.compile(compiler as Uint8Array<ArrayBuffer>),
        ...sortPack(await unpack(headers), await unpack(pack)),
        recipe,
        run,
      };
      ({ software } = await makeSoftware(kit, order.configH));
      await keepBuilt(folder, key, software).catch(() => undefined);
    }
    tell({ id, at: 'done', software }, [software.buffer]);
  } catch (err) {
    const { trouble, lines } = err instanceof MakeProblem ? err : new MakeProblem(err instanceof RangeError ? 'no-memory' : 'broken', [String(err)]);
    tell({ id, at: 'trouble', trouble, lines });
  }
}

self.onmessage = ({ data }: MessageEvent<Order>) => {
  last = last.then(() => work(data));
};
