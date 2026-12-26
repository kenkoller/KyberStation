// Which half of the Ignition & Retraction page is open. Outside the page,
// because the row under the blade opens either half from anywhere.

import { create } from 'zustand';

export type IgnitionRetractionTab = 'ignition' | 'retraction';

export const DEFAULT_IGNITION_RETRACTION_TAB: IgnitionRetractionTab = 'ignition';

export const useTransitionTab = create<{
  tab: IgnitionRetractionTab;
  setTab: (tab: IgnitionRetractionTab) => void;
}>((set) => ({
  tab: DEFAULT_IGNITION_RETRACTION_TAB,
  setTab: (tab) => set({ tab }),
}));
