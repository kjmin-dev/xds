<!--
  @component
  A native button. It also opens a Menu or a Tooltip it is the trigger of: their props reach it
  through context.

  `focus()`, `blur()` and `element()` on the instance reach the native button.
-->
<script module lang="ts">
  import type { ButtonBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { FocusEventHandler } from "svelte/elements";
  import type { RootProps } from "./root.ts";

  export {
    type ButtonAppearanceSpec,
    type ButtonBorderWidthRef,
    type ButtonColorRef,
    type ButtonDisabledStateSpec,
    type ButtonRadiusRef,
    type ButtonSelectedStateSpec,
    type ButtonShadowRef,
    type ButtonStateSpec,
    type ButtonVariant,
    type ButtonVariantStyle,
    type ControlSize,
    type CustomButtonVariant,
    defineButtonVariant,
    isCustomButtonVariant,
  } from "@acme/ui-core";

  export type ButtonProps = ButtonBaseProps &
    RootProps & {
      onPress?: () => void;
      onFocus?: FocusEventHandler<HTMLButtonElement>;
      onBlur?: FocusEventHandler<HTMLButtonElement>;
      /** Leave it out for a button that holds only an icon, and name that one with `aria-label`. */
      children?: Snippet;
    };
</script>

<script lang="ts">
  import {
    BUTTON_ICON,
    buttonClass,
    buttonStyleString,
    buttonVariantAttributes,
    classes,
    isHeld,
    rootAttributes,
  } from "@acme/ui-core";
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { useDefaults } from "./defaults.svelte.ts";
  import Icon from "./Icon.svelte";
  import Spinner from "./Spinner.svelte";
  import { withTrigger } from "./trigger.svelte.ts";

  let {
    variant: ownVariant,
    size: ownSize,
    iconStart,
    iconEnd,
    selected,
    disabled,
    loading,
    fullWidth = false,
    type = "button",
    onPress,
    onFocus,
    onBlur,
    "aria-label": ariaLabel,
    class: className,
    style,
    children,
    ...rest
  }: ButtonProps = $props();

  const defaults = useDefaults("Button");
  const variant = $derived(ownVariant ?? defaults().variant ?? "secondary");
  const size = $derived(ownSize ?? defaults().size ?? "md");

  const icon = $derived(BUTTON_ICON[size]);
  const held = $derived(isHeld({ variant, selected, disabled }));
  const attributes = withTrigger(
    (): HTMLButtonAttributes => ({
      ...buttonVariantAttributes(variant),
      type,
      // The recipe gives the root part, `acme-button`.
      class: classes(
        buttonClass({
          variant,
          size,
          iconOnly: children === undefined && (iconStart !== undefined || iconEnd !== undefined),
          fullWidth,
        }),
        className,
      ),
      style: buttonStyleString(variant, style),
      disabled,
      // Loading keeps the button focusable, so focus is not lost while it waits.
      "aria-disabled": loading ? "true" : undefined,
      "aria-busy": loading ? "true" : undefined,
      "data-pending": loading ? "" : undefined,
      "aria-pressed": selected === undefined ? undefined : selected ? "true" : "false",
      "aria-label": ariaLabel,
      onclick: (event) => {
        // The press was taken already: block keyboard Enter/Space form submit or reset too.
        if (loading) {
          event.preventDefault();
          return;
        }
        onPress?.();
      },
      onfocus: onFocus,
      onblur: onBlur,
    }),
    () => loading === true,
  );
  let button = $state<HTMLButtonElement>();

  /** Moves the focus to the native button. */
  export function focus(options?: FocusOptions) {
    button?.focus(options);
  }

  /** Takes the focus from the native button. */
  export function blur() {
    button?.blur();
  }

  /** The native button, once it is on the page. */
  export function element(): HTMLButtonElement | undefined {
    return button;
  }
</script>

<!-- The app's id gives way to the one an overlay gives its trigger, which the overlay's own
     parts point at. -->
<button {...rootAttributes(rest)} {...attributes()} bind:this={button}
  >{#if loading}{#if iconStart}
      <!-- Where the icon was, so the button keeps its width. -->
      <span class={icon.box}><Spinner size="sm" /></span>
    {:else}<Spinner size="sm" />{/if}{:else if iconStart}<Icon
      name={iconStart}
      size={icon.size}
      filled={held}
    />{/if}{@render children?.()}{#if iconEnd}<Icon name={iconEnd} size={icon.size} />{/if}</button
>
