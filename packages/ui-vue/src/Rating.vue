<script setup lang="ts">
import { star } from "@acme/tokens/icons";
import { type RatingBaseProps, ratingOptions, ratingAtClick, ratingTabIndex } from "@acme/ui-core";
import * as machine from "@zag-js/rating-group";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, getCurrentInstance, useId } from "vue";
import { useDefaults } from "./defaults.ts";
import Icon from "./Icon.vue";
export type { RatingSize } from "@acme/ui-core";
export type RatingProps = RatingBaseProps;
const props = defineProps<RatingProps>();
const emit = defineEmits<{ "update:value": [value: number] }>();
const id = useId();
const instance = getCurrentInstance();
const defaults = useDefaults("Rating", () => ({ size: props.size }), { size: "md" });
const service = useMachine(
  machine.machine,
  computed(() => ({
    id,
    ...ratingOptions(props, instance?.vnode.props ?? {}),
    onValueChange: (details: machine.ValueChangeDetails) => {
      emit("update:value", details.value);
    },
  })),
);
const api = computed(() => machine.connect(service, normalizeProps));
</script>
<template>
  <div v-bind="api.getRootProps()" class="acme-rating">
    <label v-bind="api.getLabelProps()">{{ label }}</label>
    <div v-bind="api.getControlProps()" class="acme-rating__control">
      <button
        type="button"
        role="radio"
        v-for="index in api.items"
        :key="index"
        v-bind="{
          ...api.getItemProps({ index }),
          onClick: (e: MouseEvent) => {
            if (!readOnly && !disabled) api.setValue(ratingAtClick(e, index, allowHalf ?? false));
          },
        }"
        :aria-roledescription="undefined"
        :disabled="api.getItemState({ index }).disabled"
        :tabindex="ratingTabIndex(api.getItemState({ index }))"
        class="acme-rating__item"
      >
        <Icon :icon="star" :size="defaults.size" /><span class="acme-rating__fill"
          ><Icon :icon="star" :size="defaults.size" filled
        /></span>
      </button>
    </div>
    <input v-bind="api.getHiddenInputProps()" />
  </div>
</template>
