import type { CardTheme } from './cardTypes';

export const DEFAULT_THEME: CardTheme = {
  id: 'default',
  backdropBladeWash: 0.25,
  backdropMid: '#141826',
  backdropOuter: '#0a0d18',
  backdropEdge: '#05070e',
  bladeComposite: 'lighter',
  name: '#ecf2ff',
  text: '#b3c8f0',
  quiet: '#8298c4',
};

export const LIGHT_THEME: CardTheme = {
  id: 'light',
  backdropBladeWash: 0.08,
  backdropMid: '#e8edf5',
  backdropOuter: '#dce2ec',
  backdropEdge: '#c8cfd9',
  // Adding light to white only makes white, and the blade loses its color.
  bladeComposite: 'source-over',
  name: '#0e121c',
  text: '#333f56',
  quiet: '#4a566d',
};

export const IMPERIAL_THEME: CardTheme = {
  id: 'imperial',
  backdropBladeWash: 0.35,
  backdropMid: '#1e0f12',
  backdropOuter: '#12080a',
  backdropEdge: '#080405',
  bladeComposite: 'lighter',
  name: '#fff0f0',
  text: '#f0aeae',
  quiet: '#c77f7f',
};

export const JEDI_THEME: CardTheme = {
  id: 'jedi',
  backdropBladeWash: 0.15,
  backdropMid: '#3a2e1c',
  backdropOuter: '#2a2012',
  backdropEdge: '#181008',
  bladeComposite: 'lighter',
  name: '#fff5d8',
  text: '#e6d5a8',
  quiet: '#b8a67c',
};

export const SPACE_THEME: CardTheme = {
  id: 'space',
  backdropBladeWash: 0.1,
  backdropMid: '#050608',
  backdropOuter: '#020305',
  backdropEdge: '#000000',
  bladeComposite: 'lighter',
  name: '#ffffff',
  text: '#d0d0d0',
  quiet: '#969696',
};

export const THEME_CATALOG: Record<string, CardTheme> = {
  default: DEFAULT_THEME,
  light: LIGHT_THEME,
  imperial: IMPERIAL_THEME,
  jedi: JEDI_THEME,
  space: SPACE_THEME,
};

export function getTheme(id: string): CardTheme {
  return THEME_CATALOG[id] ?? DEFAULT_THEME;
}
