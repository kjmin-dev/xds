import type { RootAttributes } from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";

/**
 * What every component takes for its root element, beside its root part (`acme-<name>`): the
 * app's own handle on it. Its root is its outermost element, or the surface of an overlay. An
 * `id` and `data-*` attributes, such as a test's `data-testid`, go on it too.
 */
export type RootProps = RootAttributes & {
  /** Added to the classes of the component's root element. */
  class?: string;
  /** Inline style on the component's root element, laid over any it sets itself. */
  style?: JSX.CSSProperties | string;
};

const isRootAttribute = (key: PropertyKey) =>
  key === "id" || (typeof key === "string" && key.startsWith("data-"));

/**
 * The `id` and `data-*` attributes among a component's props, to spread on its root element.
 * A live view rather than ui-core's `rootAttributes`, which copies the values: an attribute
 * whose prop changes follows it, and one the app leaves out is not in it, so it overrides
 * nothing it is spread before.
 */
export function rootAttributes(props: RootAttributes): RootAttributes {
  return omit(props, (key) => !isRootAttribute(key)) as RootAttributes;
}

type Style = JSX.CSSProperties | string | undefined;

const css = (style: JSX.CSSProperties | string) =>
  typeof style === "string"
    ? style
    : Object.entries(style)
        .filter(([, value]) => value !== undefined)
        .map(([property, value]) => `${property}:${String(value)}`)
        .join(";");

/**
 * The style of a root element that sets one of its own: the app's comes after it, so that it
 * wins property by property. A string cannot be merged into an object without parsing it, so a
 * string on either side makes both into one declaration list.
 */
export function layStyle(own: Style, app: Style): Style {
  if (app === undefined) return own;
  if (own === undefined) return app;
  if (typeof own === "string" || typeof app === "string") return `${css(own)};${css(app)}`;
  return { ...own, ...app };
}
