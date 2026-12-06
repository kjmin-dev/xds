import type { RootAttributes } from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { mergeProps } from "@zag-js/solid";

type Style = JSX.CSSProperties | string | undefined;

/**
 * The props Zag gives a component's root element, with the app's style laid over the one Zag
 * sets: Zag's mergeProps merges the two, where a `style` after the spread would replace Zag's.
 * The app's root attributes win over Zag's, so give the machine the app's `id` for the part
 * too (`ids`), which is how Zag finds it. Spread the result on the element.
 */
export function withStyle<T extends object>(
  zag: () => T,
  style: () => Style,
  attributes: RootAttributes = {},
): T {
  return mergeProps(zag, attributes, () => ({ style: style() })) as T;
}
