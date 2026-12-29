export type KeypadKey =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | 'backspace'
  | 'clear';

/**
 * Returns the raw text a field would contain after a key press; the field's
 * own formatter still turns it into a time or a number. A field that was just
 * opened is `fresh`: the first digit replaces the old value.
 */
export function pressKey(
  value: string,
  key: KeypadKey,
  maxLength: number,
  fresh = false,
) {
  if (key === 'clear') return '';
  if (key === 'backspace') return value.slice(0, -1);
  const next = fresh ? key : value + key;
  return next.length > maxLength ? value : next;
}
