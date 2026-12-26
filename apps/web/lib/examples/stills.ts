import type { BladeConfig } from '@kyberstation/engine';
import { stillOf, type Show, type Still } from './show';

/** Time taken from each picture of the screen, in milliseconds, so the big blade keeps moving. */
const SLICE = 5;

const jobs: Array<{ steps: ReturnType<typeof stillOf>; done: (still: Still) => void }> = [];
let frame = 0;

function work() {
  const until = performance.now() + SLICE;
  while (jobs.length > 0 && performance.now() < until) {
    const { steps, done } = jobs[0]!;
    const next = steps.next();
    if (!next.done) continue;
    jobs.shift();
    done(next.value);
  }
  frame = jobs.length > 0 ? requestAnimationFrame(work) : 0;
}

/** Works out the picture of an example that stands still, one example after the other. Returns a way to call it off. */
export function askForStill(design: BladeConfig, show: Show, done: (still: Still) => void): () => void {
  const job = { steps: stillOf(design, show), done };
  jobs.push(job);
  if (!frame) frame = requestAnimationFrame(work);
  return () => {
    const at = jobs.indexOf(job);
    if (at >= 0) jobs.splice(at, 1);
  };
}
