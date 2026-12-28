<!--
  @component
  Text that takes the person somewhere, in the type of the text around it. It is underlined, so
  it does not depend on color. With `href` it is a native link; without one, a button that
  assistive technology hears as a link. It also opens a HoverCard or a Tooltip it is the trigger
  of: their props reach it through context.

  `focus()`, `blur()` and `element()` on the instance reach the native element.
-->
<script module lang="ts">
  import type { LinkBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { FocusEventHandler } from "svelte/elements";
  import type { RootProps } from "./root.ts";

  export type LinkProps = LinkBaseProps &
    RootProps & {
      /** Called on a press, before the browser follows `href`. A disabled link never calls it. */
      onPress?: () => void;
      onFocus?: FocusEventHandler<HTMLElement>;
      onBlur?: FocusEventHandler<HTMLElement>;
      /** The text, which names the link. */
      children: Snippet;
    };
</script>

<script lang="ts">
  import {
    classes,
    LINK_ICON,
    LINK_PARTS,
    linkElement,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import Icon from "./Icon.svelte";
  import { withTrigger } from "./trigger.svelte.ts";

  let {
    href,
    external = false,
    disabled = false,
    onPress,
    onFocus,
    onBlur,
    class: className,
    style,
    children,
    ...rest
  }: LinkProps = $props();

  const shape = $derived(linkElement({ href, external, disabled }));
  let root = $state<HTMLElement>();
  const attributes = withTrigger(() => ({
    class: classes(rootPart("Link"), className),
    style,
    onclick: () => {
      if (!disabled) onPress?.();
    },
    onfocus: onFocus,
    onblur: onBlur,
  }));

  /** Moves the focus to the native element. */
  export function focus(options?: FocusOptions) {
    root?.focus(options);
  }

  /** Takes the focus from the native element. */
  export function blur() {
    root?.blur();
  }

  /** The native element, an `<a>` or a `<button>`, once it is on the page. */
  export function element(): HTMLElement | undefined {
    return root;
  }
</script>

<svelte:element
  this={shape.tag}
  bind:this={root}
  {...rootAttributes(rest)}
  {...attributes()}
  {...shape.attributes}
  >{@render children()}{#if external}<Icon
      icon={LINK_ICON.icon}
      size={LINK_ICON.size}
      class={LINK_PARTS.icon}
    />{/if}</svelte:element
>
