/** The part of a key event that says whether an input method has the key. */
export type CompositionKey = {
  readonly isComposing?: boolean | undefined;
  readonly keyCode?: number | undefined;
};

/**
 * Whether a key is the input method's, which is composing a syllable or a word with it: Enter
 * takes the word and Escape drops it, and neither is meant for the field. Every field that acts on
 * a key asks here first. Safari ends the composition before it sends the key that did, and marks
 * that key with this code alone. In React, give it the native event.
 */
export function isCompositionKey({ isComposing, keyCode }: CompositionKey): boolean {
  return isComposing === true || keyCode === 229;
}
