import {
  BUTTON_ICON,
  type ButtonBaseProps,
  buttonClass,
  buttonStyle,
  buttonVariantAttributes,
  classes,
  isHeld,
} from "@acme/ui-core";
import type { JSX } from "@solidjs/web";
import { children, createMemo, type Element, Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { layStyle, type RootProps, rootAttributes } from "./root.ts";
import { Spinner } from "./Spinner.tsx";
import { withTrigger } from "./trigger.ts";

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
    onFocus?: JSX.FocusEventHandler<HTMLButtonElement, FocusEvent>;
    onBlur?: JSX.FocusEventHandler<HTMLButtonElement, FocusEvent>;
    /** The native button. */
    ref?: JSX.Ref<HTMLButtonElement>;
    /** Leave it out for a button that holds only an icon, and name that one with `aria-label`. */
    children?: Element;
  };

/**
 * A native button. It also opens a Menu or a Tooltip it is the trigger of: their props reach
 * it through context.
 */
export function Button(props: ButtonProps) {
  // Read once: each read of a JSX prop creates its nodes again.
  const label = children(() => props.children);
  const defaults = useDefaults("Button");
  const variant = () => props.variant ?? defaults().variant ?? "secondary";
  const size = () => props.size ?? defaults().size ?? "md";
  const icon = () => BUTTON_ICON[size()];
  const held = () =>
    isHeld({ variant: variant(), selected: props.selected, disabled: props.disabled });
  const attributes = withTrigger(
    createMemo((): JSX.ButtonHTMLAttributes<HTMLButtonElement> => ({
      ...buttonVariantAttributes(variant()),
      type: props.type ?? "button",
      // Its root part, `acme-button`, is in the recipe.
      class: classes(
        buttonClass({
          variant: variant(),
          size: size(),
          iconOnly:
            label() == null && (props.iconStart !== undefined || props.iconEnd !== undefined),
          fullWidth: props.fullWidth ?? false,
        }),
        props.class,
      ),
      style: layStyle(buttonStyle(variant()) as JSX.CSSProperties | undefined, props.style),
      disabled: props.disabled,
      // Loading keeps the button focusable, so focus is not lost while it waits.
      "aria-disabled": props.loading ? "true" : undefined,
      "aria-busy": props.loading ? "true" : undefined,
      "data-pending": props.loading ? "" : undefined,
      "aria-pressed": props.selected === undefined ? undefined : props.selected ? "true" : "false",
      "aria-label": props["aria-label"],
      onClick: (event) => {
        // The press was taken already: block keyboard Enter/Space form submit or reset too.
        if (props.loading) {
          event.preventDefault();
          return;
        }
        props.onPress?.();
      },
      onFocus: (event) => props.onFocus?.(event),
      onBlur: (event) => props.onBlur?.(event),
    })),
    () => props.loading === true,
    rootAttributes(props),
  );
  return (
    <button ref={props.ref} {...attributes}>
      <Show when={props.loading}>
        <Show when={props.iconStart} fallback={<Spinner size="sm" />}>
          {/* Where the icon was, so the button keeps its width. */}
          <span class={icon().box}>
            <Spinner size="sm" />
          </span>
        </Show>
      </Show>
      <Show when={!props.loading && props.iconStart}>
        {(name) => <Icon name={name()} size={icon().size} filled={held()} />}
      </Show>
      {label()}
      <Show when={props.iconEnd}>{(name) => <Icon name={name()} size={icon().size} />}</Show>
    </button>
  );
}
