import type { RGB } from '@kyberstation/engine';
import { fromHex, toHex } from '@/lib/simple/design';
import { Field, PickOne } from './parts';

/** The blade's color, or one of its own. */
export function ColorOrSame({ label, same, color, start, onPick }: {
  label: string;
  same: string;
  color: RGB | undefined;
  /** What its own color begins as. */
  start: RGB;
  onPick: (color: RGB | undefined) => void;
}) {
  return (
    <>
      <PickOne label={label} value={color ? 'own' : 'same'} onPick={(id) => onPick(id === 'own' ? start : undefined)}>
        <option value="same">{same}</option>
        <option value="own">A color of its own</option>
      </PickOne>
      {color && (
        <Field label="Its color">
          {(id) => <input id={id} type="color" value={toHex(color)} onChange={(e) => onPick(fromHex(e.target.value))} className="h-8 w-full rounded-interactive border border-border-subtle bg-bg-deep" />}
        </Field>
      )}
    </>
  );
}
