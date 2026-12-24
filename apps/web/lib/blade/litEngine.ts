import { designOfBlade, otherBladesDelay, wholeDesign } from '@kyberstation/codegen';
import { BladeEngine } from '@kyberstation/engine';
import type { BladeConfig } from '@kyberstation/engine';
import { applyEngineRenderPlan, planEngineRender, playedConfig } from '@/lib/engineRenderMode';
import { previewConfig } from '@/lib/liveCode';

/** Make the engine run the ProffieOS code this design exports. */
export function applyDesign(engine: BladeEngine, config: BladeConfig): void {
  applyEngineRenderPlan(engine, planEngineRender(config, { boardId: 'proffie-v3', hardwarePreview: true, topology: engine.topology }));
}

/** How long it takes until every blade of the saber is out. `others` is how many there are besides the main one. */
export function msToLight(design: BladeConfig, others: number): number {
  const config = wholeDesign(design);
  const blades = Array.from({ length: others + 1 }, (_, blade) =>
    (blade > 0 ? otherBladesDelay(config, blade) : 0) + (previewConfig(designOfBlade(config, blade)).ignitionMs ?? 320));
  return Math.max(...blades);
}

/** Ignite and wait until every blade is fully lit. */
export function lightUp(engine: BladeEngine, design: BladeConfig): void {
  const config = playedConfig(design);
  const step = 16;
  engine.ignite();
  const frames = Math.ceil(((config.preonEnabled ? config.preonMs ?? 300 : 0) + msToLight(design, engine.topology.segments.length - 1)) / step) + 10;
  for (let i = 0; i < frames; i++) engine.update(step, config);
}
