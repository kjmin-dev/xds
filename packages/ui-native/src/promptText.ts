/** A trigger at the start of a word, and what has been typed after it, up to the caret. */
const TRIGGER = /(?:^|\s)([/@])(\S*)$/;

/** How many lines the field shows with little text, and how many before it scrolls. */
const MIN_LINES = 2;
const MAX_LINES = 8;

/** The least and the most height of the field, whose lines grow with the system's text size. */
export function promptHeights(
  lineHeight: number,
  fontScale: number,
  padding: number,
): { minHeight: number; maxHeight: number } {
  const height = (lines: number) => Math.ceil(lines * lineHeight * fontScale + 2 * padding);
  return { minHeight: height(MIN_LINES), maxHeight: height(MAX_LINES) };
}

/**
 * Where the caret is after an edit, from the text before and after it. `selectionEnd` is where
 * the last selection the field reported ended. That may be the one before the edit or the one
 * after, since Android can report the two in either order, so it only decides where the texts do
 * not: of several equal letters in a row, any may be the new one.
 */
export function caretAfterEdit(previous: string, next: string, selectionEnd: number): number {
  const shorter = Math.min(previous.length, next.length);
  let start = 0;
  while (start < shorter && previous[start] === next[start]) start++;
  let kept = 0;
  while (
    kept < shorter - start &&
    previous[previous.length - 1 - kept] === next[next.length - 1 - kept]
  )
    kept++;
  const last = next.length - kept;
  const grown = next.length - previous.length;
  const fits = (caret: number) =>
    caret >= Math.max(0, grown) &&
    caret <= last &&
    next.slice(caret) === previous.slice(caret - grown);
  return [selectionEnd + grown, selectionEnd].find(fits) ?? last;
}

/** The trigger the caret stands behind, if it does. */
export function triggerBefore(
  text: string,
  caret: number,
): { trigger: string; query: string } | undefined {
  const [, trigger, query] = TRIGGER.exec(text.slice(0, caret)) ?? [];
  return trigger === undefined || query === undefined ? undefined : { trigger, query };
}

/** The person edited the field: tells the app its whole text, and a trigger being typed. */
export function promptEdited(
  edit: { previous: string; next: string; selectionEnd: number },
  app: {
    onChange?: ((value: string) => void) | undefined;
    onTrigger?: ((trigger: string, query: string) => void) | undefined;
  },
): void {
  const { previous, next, selectionEnd } = edit;
  app.onChange?.(next);
  const found = triggerBefore(next, caretAfterEdit(previous, next, selectionEnd));
  if (found) app.onTrigger?.(found.trigger, found.query);
}
