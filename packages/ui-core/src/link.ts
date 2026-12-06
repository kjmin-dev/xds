import { externalLink, type IconGlyph } from "@acme/tokens/icons";
import type { IconSize } from "./icon.ts";

/** Link's props in every framework, short of its text and its press handler. */
export type LinkBaseProps = {
  /**
   * The address the link opens, which the browser follows. Leave it out for a link that only
   * calls `onPress`, such as one that moves to another view of the app.
   */
  href?: string;
  /** Opens outside the app, in a new tab, and shows the external-link icon after the text. */
  external?: boolean;
  /** Neither focusable nor pressable, and reported as unavailable. */
  disabled?: boolean;
};

/**
 * The classes of a Link's parts beside its root, `acme-link`: the external-link icon after the
 * text, which a library draws as its Icon with this class.
 */
export const LINK_PARTS = { icon: "acme-link__icon" } as const;

/** The icon of an external link. `sm` is as tall as body text, which the link usually sits in. */
export const LINK_ICON = { icon: externalLink, size: "sm" } as const satisfies {
  icon: IconGlyph;
  size: IconSize;
};

/** The element a Link is drawn as, and its attributes, short of the class, style and handler. */
export type LinkElement =
  | {
      tag: "a";
      attributes: {
        href?: string;
        target?: "_blank";
        rel?: string;
        role?: "link";
        "aria-disabled"?: "true";
      };
    }
  | { tag: "button"; attributes: { type: "button"; role: "link" } };

/**
 * What a Link draws. With an `href` it is an `<a>`, which the browser follows, and an external
 * one opens in a new tab that cannot reach back to this page. Without one it is a button, since
 * an `<a>` without `href` takes no focus; it keeps the link role, so it is announced as what it
 * looks like. A disabled link is an `<a>` without `href`, whichever it would be: it goes nowhere
 * and takes no focus, and `aria-disabled` reports why.
 */
export function linkElement({
  href,
  external = false,
  disabled = false,
}: LinkBaseProps): LinkElement {
  if (disabled) return { tag: "a", attributes: { role: "link", "aria-disabled": "true" } };
  if (href === undefined) return { tag: "button", attributes: { type: "button", role: "link" } };
  return {
    tag: "a",
    attributes: external ? { href, target: "_blank", rel: "noopener noreferrer" } : { href },
  };
}
