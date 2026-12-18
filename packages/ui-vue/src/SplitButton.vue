<script setup lang="ts">
import { chevronDown } from "@acme/tokens/icons";
import { rootPart, SPLIT_BUTTON_PARTS, type SplitButtonBaseProps } from "@acme/ui-core";
import { computed } from "vue";
import Button from "./Button.vue";
import { useLabels } from "./labels.ts";
import Menu from "./Menu.vue";

export type { SplitButtonItem, SplitButtonSize, SplitButtonVariant } from "@acme/ui-core";

export type SplitButtonProps = SplitButtonBaseProps;

const props = withDefaults(defineProps<SplitButtonProps>(), {
  variant: "secondary",
  size: "md",
  disabled: false,
});

const emit = defineEmits<{
  press: [];
  select: [id: string];
}>();

const labels = useLabels();
const triggerLabel = computed(() => props.menuLabel ?? labels.value.moreActions);
const menuItems = computed(() =>
  props.items.map((item) => ({
    label: item.label,
    disabled: props.disabled || item.disabled,
    danger: item.danger,
    onSelect: () => emit("select", item.id),
  })),
);
</script>

<template>
  <div role="group" :class="[rootPart('SplitButton'), SPLIT_BUTTON_PARTS.root]">
    <Button
      :variant="variant"
      :size="size"
      :disabled="disabled"
      :class="SPLIT_BUTTON_PARTS.action"
      @press="emit('press')"
    >
      {{ label }}
    </Button>
    <Menu :label="triggerLabel" align="end" :items="menuItems">
      <template #trigger>
        <Button
          :variant="variant"
          :size="size"
          :disabled="disabled"
          :icon-start="chevronDown"
          :aria-label="triggerLabel"
          :class="SPLIT_BUTTON_PARTS.trigger"
        />
      </template>
    </Menu>
  </div>
</template>
