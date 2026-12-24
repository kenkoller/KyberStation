import type { CardConfig, SaberProfile } from '@/stores/saberProfileStore';

/** The list of presets on a saber that exports use. */
export function activeCard(saber: SaberProfile): CardConfig | undefined {
  return saber.cardConfigs.find((c) => c.id === saber.activeCardConfigId) ?? saber.cardConfigs[0];
}
