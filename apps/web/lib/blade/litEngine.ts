import { BladeEngine } from '@kyberstation/engine';
import type { BladeConfig } from '@kyberstation/engine';
import { applyEngineRenderPlan, planEngineRender } from '@/lib/engineRenderMode';

/** Make the engine run the ProffieOS code this design exports. */
export function applyDesign(engine: BladeEngine, config: BladeConfig): void {
  applyEngineRenderPlan(engine, planEngineRender(config, { boardId: 'proffie-v3', hardwarePreview: true }));
}

/** Ignite and wait until the blade is fully lit. */
export function lightUp(engine: BladeEngine, config: BladeConfig): void {
  const step = 16;
  engine.ignite();
  const frames = Math.ceil(((config.preonEnabled ? config.preonMs ?? 300 : 0) + (config.ignitionMs ?? 320)) / step) + 10;
  for (let i = 0; i < frames; i++) engine.update(step, config);
}
