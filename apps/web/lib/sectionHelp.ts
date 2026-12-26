// ─── The pages of the Advanced editor: name, purpose, and guide ───
//
// The header of each page reads this. A page without an entry doesn't compile,
// and tests/docsPage.test.tsx checks that every guide link leads to a heading.

import type { SectionId } from '@/stores/uiStore';

/** The short words stand under the page's name, the long ones where there is room. */
export const TRIED = {
  no: { short: 'New, untested', long: 'New, and not tried on a real saber yet.' },
  little: { short: 'New, little tested', long: 'New. It works on our saber in one or two blades. The rest of it has not been tried on a real one yet.' },
} as const;

export interface SectionHelp {
  label: string;
  /** What you do here, in a sentence or two. */
  about: string;
  /** The part of the guides that explains it. */
  guide: string;
  /** How far it has been tried on a real saber. Left out when there is nothing to say. */
  tried?: keyof typeof TRIED;
}

export const SECTION_HELP: Record<SectionId, SectionHelp> = {
  'my-saber': {
    label: 'My sabers',
    about: 'The sabers you have. Each one has its own board, sound font and list of presets.',
    guide: '/docs/how-to#sabers',
  },
  'hardware': {
    label: 'Hardware',
    about: 'What your saber is made of. The export uses this, so check it once, above all the number of LEDs.',
    guide: '/docs/on-your-saber#which-saber',
  },
  'hilt': {
    label: 'Hilt',
    about: 'The hilt next to your blade in the preview. Pick one, or build your own from parts. Your saber gets none of it.',
    guide: '/docs/how-to#hilt',
  },
  'blade-style': {
    label: 'Blade Style',
    about: 'What the blade looks like while it is on. Pick a style from the list, then shape it with its sliders.',
    guide: '/docs#blade-styles',
  },
  'color': {
    label: 'Color',
    about: 'The color of the blade, and of the flash when it is hit, locked or blocks a shot.',
    guide: '/docs/how-to#colors',
  },
  'ignition-retraction': {
    label: 'Ignition & Retraction',
    about: 'How the blade lights up, how it goes out, and how long that takes. You can build your own.',
    guide: '/docs/how-to#ignition',
  },
  'combat-effects': {
    label: 'Combat Effects',
    about: 'What the blade does when it is hit, blocks a shot, locks with another blade, or you swing it.',
    guide: '/docs/how-to#clash',
  },
  'fine-tuning': {
    label: 'Fine tuning',
    about: 'Sliders that add something to any style: noise, a wave, a tip in another color, a second style. At rest they add nothing.',
    guide: '/docs#parameters',
    tried: 'no',
  },
  'layer-compositor': {
    label: 'Layers',
    about: 'Stack colors and other styles on your blade. The top of the list covers what is below it. Clashes and other effects always stay on top.',
    guide: '/docs/how-to#layers',
    tried: 'little',
  },
  'phases': {
    label: 'Phases',
    about: 'Give one preset several looks, and switch between them while the blade is on.',
    guide: '/docs/how-to#phases',
    tried: 'little',
  },
  'reactions': {
    label: 'Reactions',
    about: 'Decide what your blade does, and when: when this happens, do that. It works on top of any style.',
    guide: '/docs/how-to#reactions',
    tried: 'little',
  },
  'template-tree': {
    label: 'Live code',
    about: 'The ProffieOS code of your blade, for when the controls are not enough. Change it and the blade follows as you type.',
    guide: '/docs/advanced#live-code',
    tried: 'no',
  },
  'routing': {
    label: 'Live sliders',
    about: 'Sliders the saber moves by itself while the blade is on. For example: the faster you swing, the more it shimmers.',
    guide: '/docs/how-to#routing',
    tried: 'little',
  },
  'motion-simulation': {
    label: 'Try it by hand',
    about: 'Swing, tilt and twist the blade on screen to see how your design answers. Nothing here goes to the saber.',
    guide: '/docs/how-to#phone',
  },
  'gesture-controls': {
    label: 'Buttons & Gestures',
    about: 'What the buttons and gestures of your saber do. This counts for the whole saber, not for one preset.',
    guide: '/docs/how-to#buttons',
  },
  'audio': {
    label: 'Audio',
    about: 'The sounds of your saber. Load a sound font to hear it with your blade, and tune how the swings sound.',
    guide: '/docs/how-to#swings',
  },
  'output': {
    label: 'Put it on my saber',
    about: 'The steps for your saber. Files, code and other ways are here too.',
    guide: '/docs/on-your-saber#card-or-firmware',
  },
  'my-crystal': {
    label: 'Kyber Crystal',
    about: 'Your design as a kyber crystal in 3D.',
    guide: '/docs/first-blade#share',
  },
};

/** Xenopixel has pages of its own for these: its effects are built in. */
export const XENOPIXEL_ABOUT: Partial<Record<SectionId, string>> = {
  'blade-style': 'What the blade looks like while it is on. A Xenopixel has these effects built in.',
  'ignition-retraction': 'How the blade lights up. A Xenopixel has these built in.',
  'combat-effects': 'What the blade does when you block a shot or use the Force.',
  'hardware': 'The settings of your Xenopixel, such as volume, blade length and modes.',
  'gesture-controls': 'Turn the saber on and off by moving it.',
  'output': 'The settings files for the SD card of your Xenopixel.',
};
