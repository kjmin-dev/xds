import {
  type ChipBaseProps,
  chipClass,
  chipIcon,
  chipStyle,
  chipVariantAttributes,
  classes,
  rootPart,
} from "@acme/ui-core";
import { Show } from "solid-js";
import { useDefaults } from "./Defaults.tsx";
import { Icon } from "./Icon.tsx";
import { type RootProps, rootAttributes } from "./root.ts";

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

const ROOT = rootPart("Chip");

function mergeStyle(
  variant: ChipBaseProps["variant"],
  appStyle: RootProps["style"],
): RootProps["style"] {
  const vars = chipStyle(variant);
  if (!vars) return appStyle;
  if (typeof appStyle === "string") {
    const own = Object.entries(vars)
      .map(([k, v]) => `${k}:${v}`)
      .join(";");
    return `${own};${appStyle}`;
  }
  return { ...(vars as Exclude<RootProps["style"], string | undefined>), ...appStyle };
}

/**
 * A choice that filters what is shown. Unlike a Badge it is pressed. A selected chip is tinted,
 * outlined and marked with a check, so the state does not depend on color.
 *
 * It is a toggle button: assistive technology hears whether it is pressed.
 */
export function Chip(props: ChipProps) {
  const defaults = useDefaults("Chip");
  const variant = () => props.variant ?? defaults().variant;
  return (
    <button
      {...chipVariantAttributes(variant())}
      {...rootAttributes(props)}
      type="button"
      aria-pressed={props.selected ? "true" : "false"}
      disabled={props.disabled}
      onClick={() => props.onPress?.()}
      class={classes(ROOT, chipClass(props.selected, variant()), props.class)}
      style={mergeStyle(variant(), props.style)}
    >
      <Show when={chipIcon({ selected: props.selected, iconStart: props.iconStart })}>
        {(name) => <Icon icon={name()} size="sm" />}
      </Show>
      {props.label}
    </button>
  );
}
