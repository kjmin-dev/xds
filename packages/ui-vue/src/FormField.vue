<script setup lang="ts">
import {
  FORM_FIELD_PARTS,
  type FormFieldBaseProps,
  linkFormControl,
  rootPart,
} from "@acme/ui-core";
import { onBeforeUnmount, onMounted, useId, useTemplateRef, watch } from "vue";

export type FormFieldProps = FormFieldBaseProps;

const props = withDefaults(defineProps<FormFieldProps>(), {
  required: false,
  disabled: false,
});

const descriptionId = useId();
const errorId = useId();
const labelId = useId();
const root = useTemplateRef<HTMLDivElement>("root");
let release: (() => void) | undefined;
const link = () => {
  release?.();
  release = linkFormControl(root.value, {
    htmlFor: props.htmlFor,
    labelledBy: labelId,
    describedBy: props.error ? errorId : props.description ? descriptionId : undefined,
    required: props.required,
    invalid: Boolean(props.error),
  });
};
onMounted(link);
watch(
  () => [props.htmlFor, props.required, Boolean(props.error), Boolean(props.description)],
  link,
  { flush: "post" },
);
onBeforeUnmount(() => release?.());
</script>

<template>
  <div
    ref="root"
    :data-disabled="disabled ? 'true' : undefined"
    :data-invalid="error ? 'true' : undefined"
    :class="rootPart('FormField')"
  >
    <label :id="labelId" :for="htmlFor" :class="FORM_FIELD_PARTS.label">
      <span>{{ label }}</span>
      <span v-if="required" :class="FORM_FIELD_PARTS.required" aria-hidden="true">*</span>
    </label>
    <div :class="FORM_FIELD_PARTS.control">
      <slot />
    </div>
    <p v-if="description && !error" :id="descriptionId" :class="FORM_FIELD_PARTS.description">
      {{ description }}
    </p>
    <p v-if="error" :id="errorId" role="alert" :class="FORM_FIELD_PARTS.error">
      {{ error }}
    </p>
  </div>
</template>
