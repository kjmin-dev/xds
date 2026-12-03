import type { RootAttributes } from "@acme/ui-core";

/**
 * Layer 7 of the library's customization: what an app adds to a component's root element, the
 * one with its root part (`acme-<name>`). For an overlay that is its surface: the menu, the
 * tooltip, the dialog or the toast, while it is open. An `id` and `data-*` attributes, such as a
 * test's `data-testid`, go on it too.
 */
export type RootProps = RootAttributes & {
  /** Classes added to the root element's own. */
  class?: string;
  /** Inline style for the root element. */
  style?: string;
};
