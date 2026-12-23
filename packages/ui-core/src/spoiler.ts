export type SpoilerBaseProps = {
  label: string;
  maxLines?: number;
  expanded?: boolean;
  defaultExpanded?: boolean;
  expandLabel?: string;
  collapseLabel?: string;
};

export const SPOILER_PARTS = {
  root: "acme-spoiler",
  content: "acme-spoiler__content",
  toggle: "acme-spoiler__toggle",
} as const;

/**
 * Calls `onChange` with whether the line limit cuts `content` off, at once and as that changes,
 * and returns what stops it. A spoiler whose content fits has nothing to show more of, and so no
 * toggle. An expanded one is measured as it would be collapsed.
 */
export function watchSpoiler(
  content: HTMLElement,
  onChange: (clamped: boolean) => void,
): () => void {
  let last: boolean | undefined;
  const measure = () => {
    // The stylesheet applies the limit while this is there: measured and taken away again
    // before anything is painted.
    content.toggleAttribute("data-measure", true);
    const clamped = content.scrollHeight - content.clientHeight > 1;
    content.toggleAttribute("data-measure", false);
    if (clamped !== last) onChange((last = clamped));
  };
  measure();
  const resizes = new ResizeObserver(measure);
  resizes.observe(content);
  // A clamped content keeps its height as its text grows or shrinks.
  const changes = new MutationObserver(measure);
  changes.observe(content, { childList: true, characterData: true, subtree: true });
  return () => {
    resizes.disconnect();
    changes.disconnect();
  };
}
