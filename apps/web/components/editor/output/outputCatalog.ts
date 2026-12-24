// The pages of the Output section. The first one asks which saber you have
// and shows the recommended way; the rest are the other ways and the tools.

export type OutputStepId =
  | 'start'
  | 'export-card'
  | 'generate-code'
  | 'flash-board'
  | 'cost'
  | 'config-summary'
  | 'preview-oled';

export interface OutputStepDef {
  id: OutputStepId;
  label: string;
  description: string;
}

export const OUTPUT_STEPS: ReadonlyArray<OutputStepDef> = [
  { id: 'start', label: 'Put it on my saber', description: 'The recommended way, step by step' },
  { id: 'export-card', label: 'SD card and files', description: 'Write to the card, or download a ZIP' },
  { id: 'generate-code', label: 'config.h', description: "The settings file for your saber's software" },
  { id: 'flash-board', label: 'Install from the browser', description: 'New software over USB' },
  { id: 'cost', label: 'What it costs', description: 'Firmware space, battery and SD card' },
  { id: 'config-summary', label: 'Check the design', description: 'Style, colors and timing' },
  { id: 'preview-oled', label: 'Small screen', description: 'For sabers with a display' },
];

export const DEFAULT_OUTPUT_STEP: OutputStepId = 'start';
