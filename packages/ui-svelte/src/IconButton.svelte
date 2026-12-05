<!--
  @component
  A button that holds only an icon, in Button's variants, sizes and states. It is a square as
  tall as a Button of its size, and its pressable area is never smaller than the minimum target,
  even when the square is. Like Button, it opens a Menu or a Tooltip it is the trigger of.

  `focus()`, `blur()` and `element()` on the instance reach the native button.
-->
<script module lang="ts">
  import type { IconButtonBaseProps } from "@acme/ui-core";
  import type { FocusEventHandler } from "svelte/elements";
  import type { RootProps } from "./root.ts";

  export type IconButtonProps = IconButtonBaseProps &
    RootProps & {
      onPress?: () => void;
      onFocus?: FocusEventHandler<HTMLButtonElement>;
      onBlur?: FocusEventHandler<HTMLButtonElement>;
    };
</script>

<script lang="ts">
  import {
    buttonClass,
    buttonStyleString,
    buttonVariantAttributes,
    classes,
    ICON_BUTTON_BOX,
    isHeld,
    rootAttributes,
  } from "@acme/ui-core";
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { useDefaults } from "./defaults.svelte.ts";
  import Icon from "./Icon.svelte";
  import Spinner from "./Spinner.svelte";
  import { withTrigger } from "./trigger.svelte.ts";

  let {
    icon,
    label,
    variant: ownVariant,
    size: ownSize,
    selected,
    disabled,
    loading,
    onPress,
    onFocus,
    onBlur,
    class: className,
    style,
    ...rest
  }: IconButtonProps = $props();

  const defaults = useDefaults("IconButton");
  const variant = $derived(ownVariant ?? defaults().variant ?? "ghost");
  const size = $derived(ownSize ?? defaults().size ?? "md");

  const attributes = withTrigger(
    (): HTMLButtonAttributes => ({
      ...buttonVariantAttributes(variant),
      type: "button",
      // The recipe gives the root part, `acme-icon-button`.
      class: classes(buttonClass({ variant, size, iconButton: true }), className),
      style: buttonStyleString(variant, style),
      disabled,
      "aria-disabled": loading ? "true" : undefined,
      "aria-busy": loading ? "true" : undefined,
      "data-pending": loading ? "" : undefined,
      "aria-pressed": selected === undefined ? undefined : selected ? "true" : "false",
      "aria-label": label,
      onclick: () => {
        if (!loading) onPress?.();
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
<button {...rootAttributes(rest)} {...attributes()} bind:this={button}>
  {#if loading}
    <span class={ICON_BUTTON_BOX[size]}><Spinner size="sm" /></span>
  {:else}
    <Icon name={icon} {size} filled={isHeld({ variant, selected, disabled })} />
  {/if}
</button>
