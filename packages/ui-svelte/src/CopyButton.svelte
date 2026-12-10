<script module lang="ts">
  import type { CopyButtonBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { CopyButtonSize, CopyButtonVariant } from "@acme/ui-core";

  export type CopyButtonProps = CopyButtonBaseProps &
    RootProps & {
      onCopy?: (value: string) => void;
    };
</script>

<script lang="ts">
  import { check, copy } from "@acme/tokens/icons";
  import {
    COPY_BUTTON_PARTS,
    classes,
    copyTextToClipboard,
    DEFAULT_COPIED_DURATION_MS,
    rootAttributes,
    rootPart,
  } from "@acme/ui-core";
  import Button from "./Button.svelte";
  import { useDefaults } from "./defaults.svelte.ts";
  import { useLabels } from "./labels.svelte.ts";

  let {
    value,
    label,
    copiedLabel,
    variant,
    size,
    disabled = false,
    copiedDuration = DEFAULT_COPIED_DURATION_MS,
    onCopy,
    class: className,
    style,
    ...rest
  }: CopyButtonProps = $props();

  const defaults = useDefaults("CopyButton");
  const labels = useLabels();
  let copied = $state(false);

  const effectiveLabel = $derived(label ?? labels().copy);
  const effectiveCopiedLabel = $derived(copiedLabel ?? labels().copied);
  const effectiveVariant = $derived(variant ?? defaults().variant ?? "secondary");
  const effectiveSize = $derived(size ?? defaults().size ?? "md");

  $effect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => {
      copied = false;
    }, copiedDuration);
    return () => window.clearTimeout(timer);
  });

  function handlePress() {
    if (disabled) return;
    void copyTextToClipboard(value);
    copied = true;
    onCopy?.(value);
  }
</script>

<span
  {...rootAttributes(rest)}
  class={classes(rootPart("CopyButton"), className)}
  {style}
  data-copied={copied ? "true" : "false"}
>
  <Button
    variant={effectiveVariant}
    size={effectiveSize}
    {disabled}
    iconStart={copied ? check : copy}
    onPress={handlePress}
  >
    {copied ? effectiveCopiedLabel : effectiveLabel}
  </Button>
  <span class={COPY_BUTTON_PARTS.live} aria-live="polite" role="status">
    {copied ? effectiveCopiedLabel : ""}
  </span>
</span>
