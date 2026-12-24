import { SECTION_HELP } from '@/lib/sectionHelp';
import type { Command } from '@/stores/commandStore';
import type { SectionId } from '@/stores/uiStore';

/** The pages with a number key (see useKeyboardShortcuts). */
const NUMBER_KEYS: Partial<Record<SectionId, string>> = { 'blade-style': '2', audio: '3', output: '4' };

/** One command for every page of the Advanced editor, so a new page is found too. */
export function sectionCommands(goTo: (section: SectionId) => void, keyFor: (key: string) => string): Command[] {
  return (Object.keys(SECTION_HELP) as SectionId[]).map((section) => {
    const { label, about } = SECTION_HELP[section];
    const number = NUMBER_KEYS[section];
    return {
      id: `nav:${section}`,
      group: 'NAVIGATE',
      title: `Go to ${label}`,
      subtitle: about,
      icon: '⚒',
      ...(number && { kbd: keyFor(number) }),
      run: () => goTo(section),
    };
  });
}
