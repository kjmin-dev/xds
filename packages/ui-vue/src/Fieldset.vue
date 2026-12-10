<script setup lang="ts">
import { FIELDSET_PARTS, type FieldsetBaseProps, rootPart } from "@acme/ui-core";
import { computed, useId } from "vue";

export type FieldsetProps = FieldsetBaseProps;

const props = withDefaults(defineProps<FieldsetProps>(), {
  disabled: false,
});

const descriptionId = useId();
const errorId = useId();
const describedBy = computed(
  () =>
    [props.description ? descriptionId : "", props.error ? errorId : ""]
      .filter(Boolean)
      .join(" ") || undefined,
);
</script>

<template>
  <fieldset
    :disabled="disabled"
    :aria-describedby="describedBy"
    :data-invalid="error ? 'true' : undefined"
    :class="rootPart('Fieldset')"
  >
    <legend :class="FIELDSET_PARTS.legend">{{ legend }}</legend>
    <p v-if="description" :id="descriptionId" :class="FIELDSET_PARTS.description">
      {{ description }}
    </p>
    <div :class="FIELDSET_PARTS.body">
      <slot />
    </div>
    <p v-if="error" :id="errorId" role="alert" :class="FIELDSET_PARTS.error">
      {{ error }}
    </p>
  </fieldset>
</template>
