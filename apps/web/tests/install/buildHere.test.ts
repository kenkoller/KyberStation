// @vitest-environment jsdom
// Who makes the software: this browser when it can, otherwise a builder. With
// a pretend worker in place of the one that builds.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { News, Order } from '@/lib/install/browser/worker';

const software = new Uint8Array([1, 2, 3]);
class PretendWorker {
  static made: PretendWorker[] = [];
  static answer: (order: Order, tell: (news: News) => void) => void;
  onmessage: ((e: { data: News }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  orders: Order[] = [];
  ended = false;
  constructor() {
    PretendWorker.made.push(this);
  }
  postMessage(order: Order) {
    this.orders.push(order);
    PretendWorker.answer(order, (data) => void setTimeout(() => !this.ended && this.onmessage?.({ data })));
  }
  terminate() {
    this.ended = true;
  }
}

const V3 = '#include "proffieboard_v3_config.h"\n';
const V2 = '#include "proffieboard_v2_config.h"\n';
const LIST = { version: 1, boards: { v3: {} } };
let site: (url: string, init?: RequestInit) => Response;
let builder: typeof import('@/lib/install/builder');

beforeEach(async () => {
  vi.resetModules();
  PretendWorker.made = [];
  PretendWorker.answer = (order, tell) => order.want === 'software' && tell({ id: order.id, at: 'done', software });
  vi.stubGlobal('Worker', PretendWorker);
  site = (url) => (url.endsWith('/compiler/compiler.json') ? Response.json(LIST) : new Response('', { status: 404 }));
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => site(String(url), init));
  builder = await import('@/lib/install/builder');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('who builds', () => {
  it('this browser, for the boards the site has files for', async () => {
    expect(await builder.boardsWeBuildFor()).toEqual(['V3']);
    expect(await builder.buildSoftware(V3)).toBe(software);
    expect(PretendWorker.made[0]!.orders).toMatchObject([{ board: 'v3', want: 'software', configH: V3 }]);
    // The memory it took goes back.
    expect(PretendWorker.made[0]!.ended).toBe(true);
  });

  it('nobody, on a site without the compiler or in a browser that is too old', async () => {
    site = () => new Response('', { status: 404 });
    expect(await builder.boardsWeBuildFor()).toEqual([]);
    site = () => Response.json(LIST);
    vi.stubGlobal('DecompressionStream', undefined);
    expect(await builder.boardsWeBuildFor()).toEqual([]);
  });

  it('a builder, for a board the browser has nothing for', async () => {
    vi.stubEnv('NEXT_PUBLIC_BUILDER_URL', 'http://builder.test');
    vi.resetModules();
    builder = await import('@/lib/install/builder');
    const sent: unknown[] = [];
    site = (url, init) => {
      if (url.endsWith('.json')) return Response.json(LIST);
      if (init?.body) sent.push(init.body);
      return new Response(software as BodyInit);
    };
    expect(await builder.boardsWeBuildFor()).toEqual(['V2', 'V3']);
    expect(await builder.buildSoftware(V2)).toEqual(software);
    expect(sent).toEqual([V2]);
    expect(PretendWorker.made).toEqual([]);
  });

  it('gets the large files early, when asked', async () => {
    await builder.getReadyToBuild('V2');
    await builder.getReadyToBuild(null);
    expect(PretendWorker.made).toEqual([]);
    await builder.getReadyToBuild('V3');
    expect(PretendWorker.made[0]!.orders).toMatchObject([{ board: 'v3', want: 'files' }]);
    // The build goes to the same worker, so nothing is fetched twice.
    await builder.buildSoftware(V3);
    expect(PretendWorker.made).toHaveLength(1);
  });
});

describe('while it builds', () => {
  it('says how far the download is, and does not mistake an earlier order for its own', async () => {
    PretendWorker.answer = ({ id, want }, tell) => {
      if (want === 'files') return tell({ id, at: 'trouble', trouble: 'unreachable', lines: [] });
      tell({ id: id - 1, at: 'download', part: 0.5 });
      tell({ id: id - 1, at: 'trouble', trouble: 'unreachable', lines: [] });
      tell({ id, at: 'build' });
      tell({ id, at: 'done', software });
    };
    await builder.getReadyToBuild('V3');
    const parts: Array<number | null> = [];
    expect(await builder.buildSoftware(V3, { onPart: (p) => parts.push(p) })).toBe(software);
    expect(parts).toEqual([0.5, null]);
  });

  it('passes on what went wrong', async () => {
    PretendWorker.answer = ({ id }, tell) => tell({ id, at: 'trouble', trouble: 'compile', lines: ['x.h:1: error: no'] });
    await expect(builder.buildSoftware(V3)).rejects.toMatchObject({ trouble: 'compile', lines: ['x.h:1: error: no'] });
    // The browser ended it.
    PretendWorker.answer = () => void setTimeout(() => PretendWorker.made.at(-1)!.onerror?.({ message: '' }));
    await expect(builder.buildSoftware(V3)).rejects.toMatchObject({ trouble: 'broken' });
    expect(PretendWorker.made.every((w) => w.ended)).toBe(true);
  });

  it('stops at once when told to', async () => {
    PretendWorker.answer = () => {};
    const stop = new AbortController();
    const building = builder.buildSoftware(V3, { signal: stop.signal });
    await vi.waitFor(() => expect(PretendWorker.made[0]?.orders).toHaveLength(1));
    stop.abort();
    await expect(building).rejects.toMatchObject({ lines: ['stopped'] });
    expect(PretendWorker.made[0]!.ended).toBe(true);
  });

  it('does not wait forever for a download', async () => {
    vi.useFakeTimers();
    PretendWorker.answer = () => {};
    const building = expect(builder.buildSoftware(V3)).rejects.toMatchObject({ trouble: 'unreachable' });
    await vi.advanceTimersByTimeAsync(61_000);
    await building;
  });
});
