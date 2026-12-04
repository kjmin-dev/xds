import { afterAnimations } from "@acme/ui-core";

/**
 * Whether an overlay is on the page: from when it opens until the exit animation that its
 * stylesheet starts on `[data-state="closed"]` has finished. Zag hides a closed part at once.
 * `parts` are the elements that animate. Call it while the component is set up.
 */
export function createPresence(
  open: () => boolean,
  parts: () => readonly (Element | undefined)[],
): () => boolean {
  let exited = $state(true);
  // Derived, so that the effect runs as the overlay opens or closes, not on every change to the
  // machine that `open` usually reads.
  const isOpen = $derived(open());
  $effect(() => {
    if (isOpen) {
      exited = false;
      return;
    }
    // Opening again before the animation ends stops the wait.
    return afterAnimations(parts(), () => (exited = true));
  });
  const present = $derived(isOpen || !exited);
  return () => present;
}
