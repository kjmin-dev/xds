<script setup lang="ts">
import {
  clampWizardStep,
  FORM_WIZARD_PARTS,
  type FormWizardBaseProps,
  rootPart,
} from "@acme/ui-core";
import { computed, useSlots } from "vue";
import { useLabels } from "./labels.ts";

export type { FormWizardStep } from "@acme/ui-core";
export type FormWizardProps = FormWizardBaseProps;

const props = withDefaults(defineProps<FormWizardProps>(), {
  canAdvance: true,
  previousLabel: undefined,
  nextLabel: undefined,
  completeLabel: undefined,
  summary: undefined,
});
const emit = defineEmits<{
  stepChange: [step: number];
  complete: [];
}>();
const slots = useSlots();
const labels = useLabels();

const safeStep = computed(() => clampWizardStep(props.currentStep, props.steps.length));
const activeStep = computed(() => props.steps[safeStep.value]);
const isFirst = computed(() => safeStep.value <= 0);
const isLast = computed(() => props.steps.length === 0 || safeStep.value >= props.steps.length - 1);
</script>

<template>
  <div role="region" :aria-label="label" :class="rootPart('FormWizard')">
    <div :class="FORM_WIZARD_PARTS.header">
      <p v-if="steps.length > 0" :class="FORM_WIZARD_PARTS.progress" role="status">
        Step {{ safeStep + 1 }} of {{ steps.length }}
      </p>
      <ol :class="FORM_WIZARD_PARTS.steps">
        <li
          v-for="(step, index) in steps"
          :key="step.id"
          :class="FORM_WIZARD_PARTS.step"
          :aria-current="index === safeStep ? 'step' : undefined"
          :data-status="index < safeStep ? 'complete' : index === safeStep ? 'current' : 'upcoming'"
        >
          <span :class="FORM_WIZARD_PARTS.stepIndex">{{ index + 1 }}</span>
          <span :class="FORM_WIZARD_PARTS.stepTitle">{{ step.title }}</span>
        </li>
      </ol>
    </div>
    <div :class="FORM_WIZARD_PARTS.body">
      <h3 v-if="activeStep" :class="FORM_WIZARD_PARTS.heading">{{ activeStep.title }}</h3>
      <p v-if="activeStep?.description" :class="FORM_WIZARD_PARTS.description">
        {{ activeStep.description }}
      </p>
      <div v-if="slots.default" :class="FORM_WIZARD_PARTS.content">
        <slot />
      </div>
      <p v-if="summary" :class="FORM_WIZARD_PARTS.summary">{{ summary }}</p>
    </div>
    <div :class="FORM_WIZARD_PARTS.footer">
      <button
        type="button"
        :class="FORM_WIZARD_PARTS.previous"
        :disabled="isFirst"
        @click="emit('stepChange', safeStep - 1)"
      >
        {{ previousLabel ?? labels.back }}
      </button>
      <button
        v-if="isLast"
        type="button"
        :class="FORM_WIZARD_PARTS.complete"
        :disabled="!canAdvance"
        @click="emit('complete')"
      >
        {{ completeLabel ?? labels.complete }}
      </button>
      <button
        v-else
        type="button"
        :class="FORM_WIZARD_PARTS.next"
        :disabled="!canAdvance"
        @click="emit('stepChange', safeStep + 1)"
      >
        {{ nextLabel ?? "Next" }}
      </button>
    </div>
  </div>
</template>
