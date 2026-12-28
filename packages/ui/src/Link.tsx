import {
  classes,
  LINK_ICON,
  LINK_PARTS,
  type LinkBaseProps,
  linkElement,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { FocusEvent, ReactNode, Ref } from "react";
import { Icon } from "./Icon.tsx";
import type { RootProps } from "./root.ts";
import { useTrigger } from "./trigger.ts";

export type LinkProps = LinkBaseProps &
  RootProps & {
    /** Called on a press, before the browser follows `href`. A disabled link never calls it. */
    onPress?: () => void;
    onFocus?: (event: FocusEvent<HTMLElement>) => void;
    onBlur?: (event: FocusEvent<HTMLElement>) => void;
    /** The native element: an `<a>`, or a `<button>` for a link without `href`. */
    ref?: Ref<HTMLAnchorElement & HTMLButtonElement>;
    /** The text, which names the link. */
    children: ReactNode;
  };

/**
 * Text that takes the person somewhere, in the type of the text around it. It is underlined, so
 * it does not depend on color. With `href` it is a native link; without one, a button that
 * assistive technology hears as a link.
 *
 * It also opens a HoverCard or a Tooltip it is the trigger of: their props reach it through context.
 */
export function Link(props: LinkProps) {
  const {
    href,
    external = false,
    disabled = false,
    onPress,
    onFocus,
    onBlur,
    ref,
    className,
    style,
    children,
  } = props;
  const element = linkElement({ href, external, disabled });
  const own = useTrigger({
    ...rootAttributes(props),
    className: classes(rootPart("Link"), className),
    style,
    onClick: disabled ? undefined : onPress,
    onFocus,
    onBlur,
  });
  const content = (
    <>
      {children}
      {external && <Icon icon={LINK_ICON.icon} size={LINK_ICON.size} className={LINK_PARTS.icon} />}
    </>
  );
  return element.tag === "button" ? (
    // A button, since an <a> without href takes no focus, heard as the link it looks like.
    <button {...own} ref={ref} type="button" role="link">
      {content}
    </button>
  ) : (
    <a {...own} {...element.attributes} ref={ref}>
      {content}
    </a>
  );
}
