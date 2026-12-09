<!--
  @component
  A choice that filters what is shown. Unlike a Badge it is pressed. A selected chip is tinted,
  outlined and marked with a check, so the state does not depend on color.

  It is a toggle button: assistive technology hears whether it is pressed.
-->
<script module lang="ts">
  import type { ChipBaseProps } from "@acme/ui-core";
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
</script>

<script lang="ts">
  import {
    chipClass,
    chipIcon,
    chipStyleString,
    chipVariantAttributes,
    classes,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";
  import Icon from "./Icon.svelte";

  let {
    variant,
    label,
    selected,
    iconStart,
    disabled,
    onPress,
    class: className,
    style,
    ...rest
  }: ChipProps = $props();

  const defaults = useDefaults("Chip");
  const effectiveVariant = $derived(variant ?? defaults().variant);
  const icon = $derived(chipIcon({ selected, iconStart }));
</script>

<button
  {...chipVariantAttributes(effectiveVariant)}
  {...rootAttributes(rest)}
  type="button"
  aria-pressed={selected ? "true" : "false"}
  {disabled}
  onclick={() => onPress?.()}
  class={classes(rootPart("Chip"), chipClass(selected, effectiveVariant), className)}
  style={chipStyleString(effectiveVariant, style)}
  >{#if icon}<Icon {icon} size="sm" />{/if}{label}</button
>
