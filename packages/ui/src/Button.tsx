import {
  BUTTON_ICON,
  type ButtonBaseProps,
  buttonClass,
  buttonStyle,
  buttonVariantAttributes,
  classes,
  isHeld,
  rootAttributes,
} from "@acme/ui-core";
import type { CSSProperties, FocusEvent, MouseEvent, ReactNode, Ref } from "react";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import type { RootProps } from "./root.ts";
import { Spinner } from "./Spinner.tsx";
import { useTrigger } from "./trigger.ts";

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
    onFocus?: (event: FocusEvent<HTMLButtonElement>) => void;
    onBlur?: (event: FocusEvent<HTMLButtonElement>) => void;
    /** The native button. */
    ref?: Ref<HTMLButtonElement>;
    /** Leave it out for a button that holds only an icon, and name that one with `aria-label`. */
    children?: ReactNode;
  };

/**
 * A native button. It also opens a Menu or a Tooltip it is the trigger of: their props reach
 * it through context.
 */
export function Button(props: ButtonProps) {
  const defaults = useDefaults("Button");
  const {
    iconStart,
    iconEnd,
    selected,
    disabled = false,
    loading = false,
    fullWidth = false,
    type = "button",
    onPress,
    onFocus,
    onBlur,
    ref,
    "aria-label": label,
    className,
    style,
    children,
  } = props;
  const variant = props.variant ?? defaults.variant ?? "secondary";
  const size = props.size ?? defaults.size ?? "md";
  const icon = BUTTON_ICON[size];
  const variantStyle = buttonStyle(variant);
  const attributes = useTrigger(
    {
      ...buttonVariantAttributes(variant),
      ...rootAttributes(props),
      // The recipe's first class is the root part, `acme-button`.
      className: classes(
        buttonClass({
          variant,
          size,
          iconOnly: children == null && (iconStart !== undefined || iconEnd !== undefined),
          fullWidth,
        }),
        className,
      ),
      style: variantStyle ? { ...(variantStyle as CSSProperties), ...style } : style,
      disabled,
      // Loading keeps the button focusable, so focus is not lost while it waits.
      "aria-disabled": loading || undefined,
      "aria-busy": loading || undefined,
      "data-pending": loading ? "" : undefined,
      "aria-pressed": selected,
      "aria-label": label,
      onClick: (event: MouseEvent<HTMLButtonElement>) => {
        // The press was taken already: block keyboard Enter/Space form submit or reset too.
        if (loading) {
          event.preventDefault();
          return;
        }
        onPress?.();
      },
      // Joined with an overlay's own: a Tooltip opens on focus too.
      onFocus,
      onBlur,
    },
    loading,
  );
  return (
    // Zag finds the trigger by its part attribute, not by a ref, so the app's ref takes nothing
    // from a Menu or a Tooltip around the button.
    // oxlint-disable-next-line react/button-has-type -- one of the three types, from the props
    <button {...attributes} ref={ref} type={type}>
      {loading &&
        (iconStart ? (
          // Where the icon was, so the button keeps its width.
          <span className={icon.box}>
            <Spinner size="sm" />
          </span>
        ) : (
          <Spinner size="sm" />
        ))}
      {iconStart && !loading && (
        <Icon icon={iconStart} size={icon.size} filled={isHeld({ variant, selected, disabled })} />
      )}
      {children}
      {iconEnd && <Icon icon={iconEnd} size={icon.size} />}
    </button>
  );
}
