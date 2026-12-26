import { updateAir, type SavedDesigns } from '@kyberstation/codegen';
import type { BladeConfig } from '@kyberstation/engine';
import { validateBladeConfig } from '@/lib/bladeConfigIO';

/** The KyberStation design saved next to this style code, if there is one. */
export function savedDesignFor(designs: SavedDesigns, styleCode: string): BladeConfig | null {
  const design = designs.designFor(styleCode);
  return validateBladeConfig(design) ? updateAir(design) : null;
}
