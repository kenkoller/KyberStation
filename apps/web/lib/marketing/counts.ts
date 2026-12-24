// The numbers on the public pages, counted from the code so they can't go
// stale. Only server pages may import this: it reads the whole preset library.

import { EFFECT_LOOKS, ROUTE_SLIDERS, ROUTE_SOURCES } from '@kyberstation/codegen';
import { ALL_PRESETS, MODULATION_RECIPES } from '@kyberstation/presets';
import { BLADE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { IGNITION_STYLES, RETRACTION_STYLES } from '@/lib/transitionCatalogs';

const presetsIn = (...kinds: string[]) => ALL_PRESETS.filter((p) => kinds.includes(p.continuity ?? 'canon')).length;

export const COUNTS = {
  styles: BLADE_STYLES.length,
  ignitions: IGNITION_STYLES.length,
  retractions: RETRACTION_STYLES.length,
  effectLooks: Object.values(EFFECT_LOOKS).reduce((sum, looks) => sum + looks.length, 0),
  presets: ALL_PRESETS.length,
  starWarsPresets: presetsIn('canon', 'legends'),
  otherWorldPresets: presetsIn('pop-culture', 'mythology'),
  ownPresets: presetsIn('creative', 'showcase'),
  routeSources: Object.keys(ROUTE_SOURCES).length,
  routeSliders: Object.keys(ROUTE_SLIDERS).length,
  routeRecipes: MODULATION_RECIPES.length,
} as const;
