/** Hilts: the parts, the hilts made of them, and how to draw one. */

export * from './types';
export * from './finishes';
export { LENGTH_LIMITS, WIDTH_LIMITS, composeHilt, naturalLength, naturalWidth } from './composer';
export { drawHilt, hiltSize, pictureWidth, type HiltDrawing, type Layer } from './draw';
export type { Paint } from './paints';
export { PART_CATALOG, allParts, getPart, getPartsByType } from './catalog';
export { ASSEMBLY_CATALOG, allAssemblies, getAssembly } from './assemblies';
