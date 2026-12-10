<script setup lang="ts">
import { FORM_FIELD_PARTS, type FormFieldBaseProps, rootPart } from "@acme/ui-core";
import { useId } from "vue";

export type FormFieldProps = FormFieldBaseProps;

withDefaults(defineProps<FormFieldProps>(), {
  required: false,
  disabled: false,
});

const descriptionId = useId();
const errorId = useId();
</script>

<template>
  <div
    :data-disabled="disabled ? 'true' : undefined"
    :data-invalid="error ? 'true' : undefined"
    :class="rootPart('FormField')"
  >
    <label :for="htmlFor" :class="FORM_FIELD_PARTS.label">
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
