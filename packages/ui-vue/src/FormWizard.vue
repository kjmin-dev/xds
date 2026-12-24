<script setup lang="ts">
// Multi-step form container pairing step indicators with validation-gated navigation.
import {
  buttonClass,
  clampWizardStep,
  countLabel,
  FORM_WIZARD_PARTS,
  type FormWizardBaseProps,
  keepWizardFocus,
  rootPart,
  wizardStepStatus,
} from "@acme/ui-core";
import { computed, useTemplateRef } from "vue";
import Button from "./Button.vue";
import { useLabels } from "./labels.ts";

export type { FormWizardStep } from "@acme/ui-core";
export type FormWizardProps = FormWizardBaseProps;

const {
  label,
  steps,
  currentStep,
  canAdvance = true,
  previousLabel,
  nextLabel,
  completeLabel,
  summary,
} = defineProps<FormWizardProps>();
const emit = defineEmits<{
  stepChange: [step: number];
  complete: [];
}>();
const slots = defineSlots<{ default?(): unknown }>();
const labels = useLabels();
const root = useTemplateRef<HTMLDivElement>("root");

const current = computed(() => clampWizardStep(currentStep, steps.length));
const active = computed(() => steps[current.value]);
const last = computed(() => current.value >= steps.length - 1);

const back = () => {
  keepWizardFocus(root.value, current.value - 1);
  emit("stepChange", current.value - 1);
};
const forward = () => {
  if (!canAdvance) return;
  if (last.value) emit("complete");
  else emit("stepChange", current.value + 1);
};
</script>

<template>
  <div ref="root" role="region" :aria-label="label" :class="rootPart('FormWizard')">
    <div :class="FORM_WIZARD_PARTS.header">
      <p v-if="steps.length > 0" :class="FORM_WIZARD_PARTS.progress" role="status">
        {{ countLabel(labels.stepProgress, current, steps.length) }}
      </p>
      <ol :class="FORM_WIZARD_PARTS.steps">
        <li
          v-for="(step, index) in steps"
          :key="step.id"
          :class="FORM_WIZARD_PARTS.step"
          :aria-current="index === current ? 'step' : undefined"
          :data-status="wizardStepStatus(index, current)"
        >
          <span :class="FORM_WIZARD_PARTS.stepIndex">{{ index + 1 }}</span>
          <span :class="FORM_WIZARD_PARTS.stepTitle">{{ step.title }}</span>
          <span v-if="step.optional" :class="FORM_WIZARD_PARTS.optional">{{
            labels.optional
          }}</span>
        </li>
      </ol>
    </div>
    <div :class="FORM_WIZARD_PARTS.body">
      <h3 v-if="active" :class="FORM_WIZARD_PARTS.heading">{{ active.title }}</h3>
      <p v-if="active?.description" :class="FORM_WIZARD_PARTS.description">
        {{ active.description }}
      </p>
      <div v-if="slots.default" :class="FORM_WIZARD_PARTS.content"><slot /></div>
      <p v-if="summary" :class="FORM_WIZARD_PARTS.summary">{{ summary }}</p>
    </div>
    <div :class="FORM_WIZARD_PARTS.footer">
      <Button
        variant="secondary"
        size="sm"
        :class="FORM_WIZARD_PARTS.previous"
        :disabled="current === 0"
        @press="back"
      >
        {{ previousLabel ?? labels.back }}
      </Button>
      <!-- One button through every step, so that it keeps the focus as the last one renames it. A
        step that cannot be left yet only says so: the native attribute, which is all a Button has,
        would drop the focus of the person who came to it with this button. -->
      <button
        type="button"
        :class="[
          buttonClass({ variant: 'primary', size: 'sm' }),
          last ? FORM_WIZARD_PARTS.complete : FORM_WIZARD_PARTS.next,
        ]"
        :aria-disabled="!canAdvance || undefined"
        @click="forward"
      >
        {{ last ? (completeLabel ?? labels.complete) : (nextLabel ?? labels.next) }}
      </button>
    </div>
  </div>
</template>
