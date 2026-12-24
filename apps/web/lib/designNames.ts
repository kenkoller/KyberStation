// What people read for the ids a design holds.

import { BLADE_STYLES } from '@/components/editor/blade-style/styleCatalog';
import { IGNITION_STYLES, RETRACTION_STYLES } from './transitionCatalogs';

const names = (list: ReadonlyArray<{ id: string; label: string }>) => {
  const byId = new Map(list.map(({ id, label }) => [id, label]));
  return (id: string) => byId.get(id) ?? id;
};

export const styleName = names(BLADE_STYLES);
/** The style of a design, which may be written in code instead. */
export const styleOf = (config: { style: string; importedRawCode?: unknown }) => (config.importedRawCode ? 'Its own code' : styleName(config.style));
export const ignitionName = names(IGNITION_STYLES);
export const retractionName = names(RETRACTION_STYLES);
