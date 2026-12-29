<script setup lang="ts">
// Modal confirmation dialog for important or destructive actions. Blocks accidental scrim
// dismissal and moves initial focus to the safe cancel button. The focus stays inside, and returns
// to where it was when it closes.
import {
  ALERT_DIALOG_PARTS,
  type AlertDialogBaseProps,
  alertDialogOptions,
  buttonClass,
  captureFocusOrigin,
  dialogMachine,
  focusOnClose,
  rootPart,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onMounted, useId, useTemplateRef, watch } from "vue";
import { useDefaults } from "./defaults.ts";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";

export type { AlertDialogTone } from "@acme/ui-core";
export type AlertDialogProps = AlertDialogBaseProps;

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<AlertDialogProps>(), {
  loading: false,
  returnFocus: undefined,
});
const emit = defineEmits<{
  confirm: [];
  cancel: [];
  openChange: [open: boolean];
}>();

const defaults = useDefaults("AlertDialog", () => ({ tone: props.tone }));
const labels = useLabels();
const id = useId();
const surface = useTemplateRef<HTMLDivElement>("surface");
const cancelButton = useTemplateRef<HTMLButtonElement>("cancelButton");
let opener: HTMLElement | null = null;

const resolvedTone = computed(() => defaults.value.tone ?? "default");
const resolvedConfirm = computed(() => props.confirmLabel ?? labels.value.confirm);
const resolvedCancel = computed(() => props.cancelLabel ?? labels.value.cancel);

const handleCancel = () => {
  if (props.loading) return;
  emit("cancel");
  emit("openChange", false);
};

const handleConfirm = () => {
  if (props.loading) return;
  emit("confirm");
};

onMounted(() => trackPointerFocus());
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) opener = captureFocusOrigin(surface.value);
  },
  { flush: "sync" },
);
const service = useMachine(
  dialogMachine,
  computed(() => ({
    id,
    ...alertDialogOptions({ open: props.open, loading: props.loading, cancel: handleCancel }),
    initialFocusEl: () => cancelButton.value,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => focusOnClose(opener, props.returnFocus),
  })),
);
const api = computed(() => dialog.connect(service, normalizeProps));
</script>

<template>
  <Portal v-if="api.open">
    <div v-bind="$attrs" :class="rootPart('AlertDialog')">
      <!-- A press on the scrim keeps the focus in the dialog, which it leaves open.
           `data-inert-ignore` keeps the scrim from turning inert with the page, which a press
           goes through. -->
      <div
        v-bind="api.getBackdropProps()"
        data-inert-ignore=""
        :class="ALERT_DIALOG_PARTS.backdrop"
        @mousedown.prevent
      />
      <div v-bind="api.getPositionerProps()" :class="ALERT_DIALOG_PARTS.positioner">
        <div v-bind="api.getContentProps()" ref="surface" :class="ALERT_DIALOG_PARTS.surface">
          <div :class="ALERT_DIALOG_PARTS.header">
            <h2 v-bind="api.getTitleProps()" :class="ALERT_DIALOG_PARTS.title">{{ title }}</h2>
            <p
              v-if="description"
              v-bind="api.getDescriptionProps()"
              :class="ALERT_DIALOG_PARTS.description"
            >
              {{ description }}
            </p>
          </div>
          <div :class="ALERT_DIALOG_PARTS.actions">
            <!-- While it loads the buttons only say that they are disabled: the native attribute,
                 which is all a Button has, would drop the focus of the person who has just
                 pressed one. -->
            <button
              ref="cancelButton"
              type="button"
              :class="buttonClass({ variant: 'secondary', size: 'md' })"
              :aria-disabled="loading || undefined"
              @click="handleCancel"
            >
              {{ resolvedCancel }}
            </button>
            <button
              type="button"
              :class="
                buttonClass({
                  variant: resolvedTone === 'danger' ? 'danger' : 'primary',
                  size: 'md',
                })
              "
              :aria-disabled="loading || undefined"
              @click="handleConfirm"
            >
              {{ resolvedConfirm }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </Portal>
</template>
