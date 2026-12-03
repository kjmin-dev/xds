/** Popover's props in every framework, short of its trigger and its content. */
export type PopoverBaseProps = {
  /** Names the popover, and stands at its top. */
  title: string;
  /**
   * The side of the trigger it opens on, where it opens beside it: below unless there is no
   * room. Where fingers are used it is a sheet across the bottom of the screen instead.
   */
  placement?: "bottom" | "top";
  /** Names its close button: `close` from the closest `Labels` unless it is given. */
  closeLabel?: string;
  /**
   * Whether it is open. Given at all, even as `undefined`, the app keeps it and changes it in
   * `onOpenChange`; otherwise the popover keeps its own, from `defaultOpen`.
   */
  open?: boolean;
  /** Whether it starts open when it keeps its own. */
  defaultOpen?: boolean;
};

/**
 * The classes of a Popover's parts: its trigger (added to the Button or IconButton that opens
 * it), the positioner Zag places, the surface (the root part,
 * `acme-popover`, which takes the app's class and attributes), its header, title, close button
 * and body.
 */
export const POPOVER_PARTS = {
  trigger: "acme-popover__trigger",
  positioner: "acme-popover__positioner",
  header: "acme-popover__header",
  title: "acme-popover__title",
  close: "acme-popover__close",
  body: "acme-popover__body",
} as const;
