import { SECTION_HELP } from '@/lib/sectionHelp';
import type { Command } from '@/stores/commandStore';
import type { SectionId } from '@/stores/uiStore';

/** The pages with a number key (see useKeyboardShortcuts). */
const NUMBER_KEYS: Partial<Record<SectionId, string>> = { 'blade-style': '2', audio: '3', output: '4' };

/** What some pages were called before, and other words for them. */
const ALSO: Partial<Record<SectionId, string>> = {
  routing: 'Routing, routes, modulation',
  'motion-simulation': 'Motion Simulation',
  'my-saber': 'Saber Profiles',
  'gesture-controls': 'Gesture Controls, prop file',
  output: 'Export, Output, Flash, install, USB, firmware, config.h, SD card',
  audio: 'Sound font',
};

/** One command for every page of the Advanced editor, so a new page is found too. */
export function sectionCommands(goTo: (section: SectionId) => void, keyFor: (key: string) => string): Command[] {
  return (Object.keys(SECTION_HELP) as SectionId[]).map((section) => {
    const { label, about } = SECTION_HELP[section];
    const number = NUMBER_KEYS[section];
    return {
      id: `nav:${section}`,
      group: 'Pages',
      title: `Go to ${label}`,
      subtitle: about,
      also: ALSO[section],
      icon: '⚒',
      ...(number && { kbd: keyFor(number) }),
      run: () => goTo(section),
    };
  });
}
