import {
  classes,
  LINK_ICON,
  LINK_PARTS,
  type LinkBaseProps,
  linkElement,
  rootPart,
} from "@acme/ui-core";
import { dynamic, type JSX } from "@solidjs/web";
import { createMemo, type Element, Show } from "solid-js";
import { composeRefs } from "./controllable.ts";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";
import { withTrigger } from "./trigger.ts";

export type LinkProps = LinkBaseProps &
  RootProps & {
    /** Called on a press, before the browser follows `href`. A disabled link never calls it. */
    onPress?: () => void;
    onFocus?: JSX.FocusEventHandler<HTMLElement, FocusEvent>;
    onBlur?: JSX.FocusEventHandler<HTMLElement, FocusEvent>;
    /** The native element: an `<a>`, or a `<button>` for a link without `href`. */
    ref?: JSX.Ref<HTMLElement>;
    /** The text, which names the link. */
    children: Element;
  };

const ROOT = rootPart("Link");

/**
 * Text that takes the person somewhere, in the type of the text around it. It is underlined, so
 * it does not depend on color. With `href` it is a native link; without one, a button that
 * assistive technology hears as a link.
 *
 * It also opens a HoverCard or a Tooltip it is the trigger of: their props reach it through context.
 */
export function Link(props: LinkProps) {
  const element = createMemo(() =>
    linkElement({ href: props.href, external: props.external, disabled: props.disabled }),
  );
  const Tag = dynamic(() => element().tag);
  // Either element can take it, so it is typed by what both are, which a dynamic tag's own ref
  // prop is not.
  const ref = composeRefs<HTMLElement>(
    () => {},
    () => props.ref,
  );
  type Focus = FocusEvent & { currentTarget: HTMLElement; target: globalThis.Element };
  const attributes = withTrigger(
    createMemo(() => ({
      class: classes(ROOT, props.class),
      style: props.style,
      onClick: () => {
        if (!props.disabled) props.onPress?.();
      },
      onFocus: (event: Focus) => props.onFocus?.(event),
      onBlur: (event: Focus) => props.onBlur?.(event),
    })),
    undefined,
    rootAttributes(props),
  );
  return (
    <Tag ref={ref} {...attributes} {...element().attributes}>
      {props.children}
      <Show when={props.external}>
        <Icon icon={LINK_ICON.icon} size={LINK_ICON.size} class={LINK_PARTS.icon} />
      </Show>
    </Tag>
  );
}
