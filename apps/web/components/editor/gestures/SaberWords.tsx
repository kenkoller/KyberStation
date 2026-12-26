import type { PropFile } from '@/lib/propFiles';
import { Fold } from './Fold';

/** The words of saber fighting that the table and the switches use. */
const WORDS: ReadonlyArray<readonly [word: string, meaning: string]> = [
  ['Power and AUX', 'The two buttons. Power is the main one, which turns the blade on. AUX is the other one.'],
  ['Blast', 'The blade stops a blaster bolt.'],
  ['Multi-Blast', 'Every swing stops another bolt, without a button.'],
  ['Lockup', 'Two blades pressed together, for as long as you hold it.'],
  ['Drag', 'The tip dragged along the ground.'],
  ['Melt', 'The tip burning its way through metal.'],
  ['Lightning block', 'The blade catches lightning.'],
  ['Battle Mode', 'For fights: a hit becomes a lockup by itself while the blades stay together.'],
  ['Force', 'A sound from the font, and an effect on the blade if its style has one.'],
  ['Quote', 'A spoken line from the font.'],
  ['Preon', 'The sound and flash just before the blade lights up. Only some fonts have one.'],
  ['Postoff', 'What plays after the blade has gone out. Only some fonts have one.'],
  ['Power save', 'A dimmer blade, to spare the battery, if the style can do it.'],
];

/** Explains only what someone with these buttons can read on the page. */
export function SaberWords({ prop }: { prop: PropFile }) {
  const onPage = [
    ...Object.values(prop.actions).flat().flat(),
    ...prop.defines.flatMap((d) => [d.label, d.description]),
  ].join(' ').toLowerCase();
  const words = WORDS.filter(([word], i) => i === 0 || onPage.includes(word.toLowerCase()));
  return (
    <Fold title="What these words mean" help="saber-words">
      <dl className="mt-1 space-y-1.5 text-ui-sm rounded-panel border border-border-subtle bg-bg-surface p-3">
        {words.map(([word, meaning]) => (
          <div key={word} className="sm:flex sm:gap-3">
            <dt className="shrink-0 font-medium text-text-primary sm:w-32">{word}</dt>
            <dd className="text-text-secondary">{meaning}</dd>
          </div>
        ))}
      </dl>
    </Fold>
  );
}
