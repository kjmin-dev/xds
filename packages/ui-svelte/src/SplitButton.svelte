<script module lang="ts">
  import type { SplitButtonBaseProps } from "@acme/ui-core";
  import type { RootProps } from "./root.ts";

  export type { SplitButtonItem, SplitButtonSize, SplitButtonVariant } from "@acme/ui-core";

  export type SplitButtonProps = SplitButtonBaseProps &
    RootProps & {
      onPress?: () => void;
      onSelect?: (id: string) => void;
    };
</script>

<script lang="ts">
  import { chevronDown } from "@acme/tokens/icons";
  import { classes, rootAttributes, rootPart, SPLIT_BUTTON_PARTS } from "@acme/ui-core";
  import Button from "./Button.svelte";
  import { useLabels } from "./labels.svelte.ts";
  import Menu from "./Menu.svelte";

  let {
    label,
    items,
    variant = "secondary",
    size = "md",
    disabled = false,
    menuLabel,
    onPress,
    onSelect,
    class: className,
    style,
    ...rest
  }: SplitButtonProps = $props();

  const labels = useLabels();
  const triggerLabel = $derived(menuLabel ?? labels().moreActions);
  const menuItems = $derived(
    items.map((item) => ({
      label: item.label,
      disabled: disabled || item.disabled,
      danger: item.danger,
      onSelect: () => onSelect?.(item.id),
    })),
  );
</script>

<div
  {...rootAttributes(rest)}
  role="group"
  class={classes(rootPart("SplitButton"), SPLIT_BUTTON_PARTS.root, className)}
  {style}
>
  <Button {variant} {size} {disabled} class={SPLIT_BUTTON_PARTS.action} {onPress}>
    {label}
  </Button>
  <Menu label={triggerLabel} align="end" items={menuItems}>
    {#snippet trigger()}
      <Button
        {variant}
        {size}
        {disabled}
        iconStart={chevronDown}
        aria-label={triggerLabel}
        class={SPLIT_BUTTON_PARTS.trigger}
      />
    {/snippet}
  </Menu>
</div>
