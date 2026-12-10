<script setup lang="ts">
import { ALERT_DIALOG_PARTS, type AlertDialogBaseProps, rootPart } from "@acme/ui-core";
import { computed, nextTick, onBeforeUnmount, useId, useTemplateRef, watch } from "vue";
import Button from "./Button.vue";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";

export type { AlertDialogTone } from "@acme/ui-core";
export type AlertDialogProps = AlertDialogBaseProps;

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<AlertDialogProps>(), {
  loading: false,
});
const emit = defineEmits<{
  confirm: [];
  cancel: [];
  openChange: [open: boolean];
}>();

const defaults = useDefaults("AlertDialog", () => ({ tone: props.tone }));
const labels = useLabels();
const titleId = useId();
const descriptionId = useId();
const cancelWrap = useTemplateRef<HTMLDivElement>("cancelWrap");

const resolvedTone = computed(() => defaults.value.tone ?? "default");
const resolvedConfirm = computed(() => props.confirmLabel ?? labels.value.confirm);
const resolvedCancel = computed(() => props.cancelLabel ?? labels.value.cancel);

const onKeyDown = (event: KeyboardEvent) => {
  if (event.key === "Escape" && !props.loading) {
    event.preventDefault();
    emit("cancel");
    emit("openChange", false);
  }
};

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      window.addEventListener("keydown", onKeyDown);
      await nextTick();
      cancelWrap.value?.querySelector("button")?.focus();
    } else {
      window.removeEventListener("keydown", onKeyDown);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeyDown);
});

const handleCancel = () => {
  if (props.loading) return;
  emit("cancel");
  emit("openChange", false);
};

const handleConfirm = () => {
  if (props.loading) return;
  emit("confirm");
};
</script>

<template>
  <Portal v-if="open">
    <div v-bind="$attrs" :class="rootPart('AlertDialog')">
      <div :class="ALERT_DIALOG_PARTS.backdrop" aria-hidden="true" />
      <div :class="ALERT_DIALOG_PARTS.positioner">
        <div
          role="alertdialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :aria-describedby="description ? descriptionId : undefined"
          :class="ALERT_DIALOG_PARTS.surface"
        >
          <div :class="ALERT_DIALOG_PARTS.header">
            <h2 :id="titleId" :class="ALERT_DIALOG_PARTS.title">{{ title }}</h2>
            <p v-if="description" :id="descriptionId" :class="ALERT_DIALOG_PARTS.description">
              {{ description }}
            </p>
          </div>
          <div :class="ALERT_DIALOG_PARTS.actions">
            <div ref="cancelWrap">
              <Button variant="secondary" size="md" :disabled="loading" @press="handleCancel">
                {{ resolvedCancel }}
              </Button>
            </div>
            <Button
              :variant="resolvedTone === 'danger' ? 'danger' : 'primary'"
              size="md"
              :disabled="loading"
              @press="handleConfirm"
            >
              {{ resolvedConfirm }}
            </Button>
          </div>
        </div>
      </div>
    </div>
  </Portal>
</template>
