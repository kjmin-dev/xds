// Zag's overlays listen for Escape on the document in the capture phase, before a field inside
// them sees the key, so a field cannot keep the key by stopping it. A field marks itself with
// `data-uses-escape` while Escape does something in it, such as clearing it, and every overlay
// checks for the mark.

/** What Zag gives `dismissable` of an attempt to close an overlay, as far as it matters here. */
export type DismissAttempt = { reason: string; event?: Event | undefined };

/**
 * For the `dismissable` of every overlay machine: false for an Escape that a field uses, so that
 * Escape in a SearchField inside a Dialog clears the field and the Dialog stays.
 *
 * It takes the key's event alone too: a copy that `xds eject` made while Zag asked with
 * `onEscapeKeyDown` hands it over so, and Zag then looked at whether the event was prevented.
 */
export function leaveEscapeToFields(attempt: DismissAttempt | KeyboardEvent): boolean {
  if ("reason" in attempt && attempt.reason !== "escape-key") return true;
  const event = "reason" in attempt ? attempt.event : attempt;
  if (!(event?.target instanceof Element) || !event.target.closest("[data-uses-escape]"))
    return true;
  event.preventDefault();
  return false;
}

/**
 * The `dismissable` of a dialog from what its app allows: nothing closes one that is not
 * `dismissible`, and with `dismissOnPressOutside` false only Escape does, and what stands for it.
 */
export function overlayDismissable({
  dismissible = true,
  dismissOnPressOutside = true,
}: {
  dismissible?: boolean | undefined;
  dismissOnPressOutside?: boolean | undefined;
}): false | ((attempt: DismissAttempt) => boolean) {
  // Not a function that says no: Zag would still take Android's Back for the dialog, which would
  // then neither close it nor go back.
  if (!dismissible) return false;
  return (attempt) =>
    (dismissOnPressOutside ||
      (attempt.reason !== "interact-outside" && attempt.reason !== "focus-outside")) &&
    leaveEscapeToFields(attempt);
}
