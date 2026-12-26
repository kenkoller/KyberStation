/** The guides, in reading order. */
export const GUIDES = [
  {
    slug: 'first-blade',
    title: 'Your first blade',
    minutes: 5,
    summary: 'Pick a blade, swing it, make it yours, then save and share it. You don’t need a saber.',
  },
  {
    slug: 'on-your-saber',
    title: 'Put it on your saber',
    minutes: 15,
    summary: 'Find out which saber you have, choose between SD card and firmware, and fix common problems.',
  },
  {
    slug: 'update-mode',
    title: 'Update mode (DFU), step by step',
    minutes: 5,
    summary: 'Only for new software: which two buttons to press, how to tell it worked, and what to do when something goes wrong.',
  },
  {
    slug: 'how-to',
    title: 'How do I…?',
    minutes: 10,
    summary: 'Short steps for one thing at a time: a blade that changes after five hits, a word written in the air, your own ignition, swings that sound different.',
  },
  {
    slug: 'advanced',
    title: 'Go further',
    minutes: 20,
    summary: 'For people who flash their own Proffieboard: importing a config, writing code, and how the exported code works.',
  },
] as const;

export type GuideSlug = (typeof GUIDES)[number]['slug'];

export const guideHref = (slug: GuideSlug) => `/docs/${slug}`;

export const FLASH_GUIDE_URL = 'https://github.com/kenkoller/KyberStation/blob/main/docs/FLASH_GUIDE.md';
/** Drivers for Windows, and the rules for Linux. */
export const PROFFIEBOARD_SETUP_URL = 'https://pod.hubbe.net/proffieboard-setup.html';
export const ISSUES_URL = 'https://github.com/kenkoller/KyberStation/issues';
