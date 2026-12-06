import { chevronRight, type IconGlyph } from "@acme/tokens/icons";
import type { IconSize } from "./icon.ts";

/** One place of a Breadcrumb's trail. */
export type BreadcrumbItem = {
  label: string;
  /** The address the place's link opens. Leave it out for one that only calls `onPress`. */
  href?: string;
  /** Called when the place's link is pressed, before the browser follows `href`. */
  onPress?: () => void;
};

/** Breadcrumb's props in every framework. */
export type BreadcrumbBaseProps = {
  /**
   * The places from the top of the app down to the current one, which is the last. Every place
   * but the last is a link; the last is where the person is, and is not.
   */
  items: readonly BreadcrumbItem[];
  /**
   * Names the trail's navigation landmark for assistive technology: `breadcrumb` from the
   * closest `Labels`, "Breadcrumb" in English, unless it is given.
   */
  label?: string;
};

/**
 * The classes of a Breadcrumb's parts beside its root, `acme-breadcrumb`, a `<nav>`: the list,
 * one item per place, the chevron between two places, and the current place.
 */
export const BREADCRUMB_PARTS = {
  list: "acme-breadcrumb__list",
  item: "acme-breadcrumb__item",
  separator: "acme-breadcrumb__separator",
  current: "acme-breadcrumb__current",
} as const;

/**
 * The chevron between two places. `xs` sits on the line of detail text, the trail's type, and
 * the chevron points onward, so it mirrors in a right-to-left layout.
 */
export const BREADCRUMB_SEPARATOR = { icon: chevronRight, size: "xs" } as const satisfies {
  icon: IconGlyph;
  size: IconSize;
};
