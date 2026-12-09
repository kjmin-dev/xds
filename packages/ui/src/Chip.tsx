import {
  type ChipBaseProps,
  chipClass,
  chipIcon,
  chipStyle,
  chipVariantAttributes,
  classes,
  rootAttributes,
  rootPart,
} from "@acme/ui-core";
import type { CSSProperties } from "react";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import type { RootProps } from "./root.ts";

export {
  type ChipAppearanceSpec,
  type ChipBorderWidthRef,
  type ChipColorRef,
  type ChipDisabledStateSpec,
  type ChipRadiusRef,
  type ChipSelectedStateSpec,
  type ChipStateSpec,
  type ChipVariant,
  type ChipVariantStyle,
  type CustomChipVariant,
  defineChipVariant,
  isCustomChipVariant,
} from "@acme/ui-core";

export type ChipProps = ChipBaseProps &
  RootProps & {
    onPress?: () => void;
  };

/**
 * A choice that filters what is shown. Unlike a Badge it is pressed. A selected chip is tinted,
 * outlined and marked with a check, so the state does not depend on color.
 *
 * It is a toggle button: assistive technology hears whether it is pressed.
 */
export function Chip(props: ChipProps) {
  const defaults = useDefaults("Chip");
  const { label, selected = false, onPress, iconStart, disabled = false, className, style } = props;
  const variant = props.variant ?? defaults.variant;
  const variantStyle = chipStyle(variant);
  const icon = chipIcon({ selected, iconStart });
  return (
    <button
      {...chipVariantAttributes(variant)}
      {...rootAttributes(props)}
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onPress}
      className={classes(rootPart("Chip"), chipClass(selected, variant), className)}
      style={variantStyle ? { ...(variantStyle as CSSProperties), ...style } : style}
    >
      {icon && <Icon icon={icon} size="sm" />}
      {label}
    </button>
  );
}
