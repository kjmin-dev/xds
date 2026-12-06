<script module lang="ts">
  import type { TextBaseProps } from "@acme/ui-core";
  import type { Snippet } from "svelte";
  import type { RootProps } from "./root.ts";

  export {
    type CustomTextVariant,
    defineTextVariant,
    isCustomTextVariant,
    type TextAppearanceSpec,
    type TextColorRef,
    type TextFontFamilyRef,
    type TextFontSizeRef,
    type TextFontWeightRef,
    type TextLineHeightRef,
    type TextTone,
    type TextVariant,
    type TextVariantStyle,
  } from "@acme/ui-core";

  export type TextProps = TextBaseProps &
    RootProps & {
      /** The element to render. Pick it for the document outline (`h1`, `h2`, `p`), not for looks. */
      as?: keyof HTMLElementTagNameMap;
      children: Snippet;
    };
</script>

<script lang="ts">
  import {
    classes,
    rootAttributes,
    rootPart,
    textClass,
    textStyleString,
    textVariantAttributes,
  } from "@acme/ui-core";
  import { useDefaults } from "./defaults.svelte.ts";

  let {
    variant: ownVariant,
    tone: ownTone,
    as = "p",
    class: className,
    style,
    children,
    ...rest
  }: TextProps = $props();

  const defaults = useDefaults("Text");
  const variant = $derived(ownVariant ?? defaults().variant);
  const tone = $derived(ownTone ?? defaults().tone);
  const hasExplicitTone = $derived(ownTone !== undefined);
  const mergedStyle = $derived(
    textStyleString(variant, hasExplicitTone ? ownTone : undefined, style),
  );
</script>

<svelte:element
  this={as}
  {...textVariantAttributes(variant)}
  {...rootAttributes(rest)}
  class={classes(rootPart("Text"), textClass({ variant, tone, hasExplicitTone }), className)}
  style={mergedStyle}>{@render children()}</svelte:element
>
