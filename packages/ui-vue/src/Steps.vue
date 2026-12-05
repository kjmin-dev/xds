<script setup lang="ts">
import { stepDescribedBy, stepsMachineProps, type StepsBaseProps } from "@acme/ui-core";
import * as steps from "@zag-js/steps";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, getCurrentInstance, useId } from "vue";
import { useDefaults } from "./defaults.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
export type { StepItem, StepsLayout } from "@acme/ui-core";
export type StepsProps = StepsBaseProps;
const props = defineProps<StepsProps>();
const emit = defineEmits<{ "update:value": [value: string] }>();
const instance = getCurrentInstance();
const interactive = () => Boolean(instance?.vnode.props?.["onUpdate:value"]);
const defaults = useDefaults("Steps", () => ({ layout: props.layout }), { layout: "horizontal" });
const labels = useLabels();
const id = useId();
const service = useMachine(
  steps.machine,
  computed(() => ({
    ...stepsMachineProps(props, defaults.value.layout),
    id,
    onValueChange: (details: steps.ValueChangeDetails) => {
      if (details.value !== null && details.value !== steps.COMPLETE)
        emit("update:value", details.value);
    },
  })),
);
const api = computed(() => steps.connect(service, normalizeProps));
</script>
<template>
  <ol :aria-label="label" class="acme-steps" :data-layout="defaults.layout">
    <li
      v-for="(item, index) in props.steps"
      :key="item.value"
      class="acme-steps__item"
      :aria-current="value === item.value ? 'step' : undefined"
      :data-current="value === item.value || undefined"
      :data-completed="item.completed || undefined"
      :data-invalid="item.error !== undefined || undefined"
    >
      <span class="acme-steps__indicator" aria-hidden="true"
        ><Icon v-if="item.completed && item.error === undefined" name="check" size="sm" /><template
          v-else
          >{{ item.error !== undefined ? "!" : index + 1 }}</template
        ></span
      >
      <div class="acme-steps__words">
        <button
          v-if="interactive()"
          type="button"
          class="acme-steps__trigger"
          :disabled="item.disabled"
          :aria-describedby="stepDescribedBy(id, index, item)"
          :aria-invalid="item.error !== undefined ? 'true' : undefined"
          @click="api.setValue(item.value)"
        >
          {{ item.label }}</button
        ><span v-else class="acme-steps__label">{{ item.label }}</span>
        <span v-if="item.completed" :id="`${id}-${index}-status`" class="acme-steps__status">{{
          completedLabel ?? labels.stepCompleted
        }}</span>
        <span
          v-if="item.description"
          :id="`${id}-${index}-description`"
          class="acme-steps__description"
          >{{ item.description }}</span
        >
        <span
          v-if="item.error !== undefined"
          :id="`${id}-${index}-error`"
          class="acme-steps__error"
          >{{ item.error }}</span
        >
      </div>
    </li>
  </ol>
</template>
