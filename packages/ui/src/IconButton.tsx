import {
  buttonClass,
  buttonStyle,
  buttonVariantAttributes,
  classes,
  ICON_BUTTON_BOX,
  type IconButtonBaseProps,
  isHeld,
  rootAttributes,
} from "@acme/ui-core";
import type { CSSProperties, FocusEvent, Ref } from "react";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import type { RootProps } from "./root.ts";
import { Spinner } from "./Spinner.tsx";
import { useTrigger } from "./trigger.ts";

export type IconButtonProps = IconButtonBaseProps &
  RootProps & {
    onPress?: () => void;
    onFocus?: (event: FocusEvent<HTMLButtonElement>) => void;
    onBlur?: (event: FocusEvent<HTMLButtonElement>) => void;
    /** The native button. */
    ref?: Ref<HTMLButtonElement>;
  };

/**
 * A button that holds only an icon, in Button's variants, sizes and states. It is a square as
 * tall as a Button of its size, and its pressable area is never smaller than the minimum
 * target, even when the square is. Like Button, it opens a Menu or a Tooltip it is the trigger
 * of.
 */
export function IconButton(props: IconButtonProps) {
  const defaults = useDefaults("IconButton");
  const {
    icon,
    label,
    selected,
    disabled = false,
    loading = false,
    onPress,
    onFocus,
    onBlur,
    ref,
    className,
    style,
  } = props;
  const variant = props.variant ?? defaults.variant ?? "ghost";
  const size = props.size ?? defaults.size ?? "md";
  const variantStyle = buttonStyle(variant);
  const attributes = useTrigger(
    {
      ...buttonVariantAttributes(variant),
      ...rootAttributes(props),
      // The recipe gives the root part, `acme-icon-button`.
      className: classes(buttonClass({ variant, size, iconButton: true }), className),
      style: variantStyle ? { ...(variantStyle as CSSProperties), ...style } : style,
      disabled,
      "aria-disabled": loading || undefined,
      "aria-busy": loading || undefined,
      "data-pending": loading ? "" : undefined,
      "aria-pressed": selected,
      "aria-label": label,
      onClick: () => {
        if (!loading) onPress?.();
      },
      onFocus,
      onBlur,
    },
    loading,
  );
  return (
    // As Button's: a Menu or a Tooltip finds it without a ref, so the app's ref is its own.
    <button {...attributes} ref={ref} type="button">
      {loading ? (
        <span className={ICON_BUTTON_BOX[size]}>
          <Spinner size="sm" />
        </span>
      ) : (
        <Icon icon={icon} size={size} filled={isHeld({ variant, selected, disabled })} />
      )}
    </button>
  );
}
