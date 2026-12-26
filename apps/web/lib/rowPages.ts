// The pages of Advanced that open from the row under the blade (DesignStrip).
// The sidebar shows the others, so each page has one way in.

import type { SectionId } from '@/stores/uiStore';

const ON_THE_ROW: readonly SectionId[] = ['color', 'blade-style', 'ignition-retraction', 'fine-tuning'];

/** While code drives the blade there is no row, and other boards only have a color there. */
export function rowPages({ proffie, driven }: { proffie: boolean; driven: boolean }): readonly SectionId[] {
  if (driven) return [];
  return proffie ? ON_THE_ROW : ['color'];
}
