import { pageDirection, watchDirection, type WritingDirection } from "@acme/ui-core";
import type { Attachment } from "svelte/attachments";

/**
 * The direction text runs in around an element, for Zag, which cannot read it itself. Attach
 * `track` to the element. Call it while the component is set up.
 */
export function createDirection(): {
  readonly current: WritingDirection;
  track: Attachment<HTMLElement>;
} {
  let current = $state(pageDirection());
  return {
    get current() {
      return current;
    },
    track: (element) =>
      watchDirection(element, (next) => {
        current = next;
      }),
  };
}
