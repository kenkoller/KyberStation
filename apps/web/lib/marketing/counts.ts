// The numbers on the public pages, counted from the code so they can't go
// stale. Presets are left out on purpose: we add them often, and no page says
// how many there are (tests/claims.test.ts). Only server pages may import
// this: it reads the whole preset library.

import { EFFECT_LOOKS, ROUTE_SLIDERS, ROUTE_SOURCES } from '@kyberstation/codegen';
import { MODULATION_RECIPES } from '@kyberstation/presets';
import { BLADE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';

export const COUNTS = {
  styles: BLADE_STYLES.length,
  ignitions: IGNITION_STYLES.length,
  retractions: RETRACTION_STYLES.length,
  effectLooks: Object.values(EFFECT_LOOKS).reduce((sum, looks) => sum + looks.length, 0),
  routeSources: Object.keys(ROUTE_SOURCES).length,
  routeSliders: Object.keys(ROUTE_SLIDERS).length,
  routeRecipes: MODULATION_RECIPES.length,
} as const;
