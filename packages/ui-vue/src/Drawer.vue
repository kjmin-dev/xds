<script setup lang="ts">
// A window that interrupts the screen for a confirmation or a short task. Everything behind it
// is dimmed and cannot be reached until it closes.
//
// It is a modal dialog named by its title and described by its description. Focus moves into
// it, stays inside it, and returns to where it was when it closes.
import {
  captureFocusOrigin,
  dialogMachine,
  focusOnClose,
  focusOnOpen,
  type DrawerBaseProps,
  overlayDismissable,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onMounted, useId, useTemplateRef, watch } from "vue";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { TriggerScope } from "./trigger.ts";

export type DrawerProps = DrawerBaseProps;

// What the app puts on the root (its class, style, id and `data-*` attributes) goes on the
// dialog: the Teleport, its root, has no element of its own.
defineOptions({ inheritAttrs: false });
// The app's id is the surface's, which Zag names too: the machine is given it, so that what
// points at the surface points at that id.
const {
  open,
  title,
  description,
  dismissible = true,
  dismissOnPressOutside = true,
  returnFocus,
  side = "end",
  closeLabel,
  id: appId,
} = defineProps<DrawerProps & { id?: string }>();
const emit = defineEmits<{
  /** On Escape and on a press outside the dialog. Set `open` to false in it. */
  close: [];
}>();
const slots = defineSlots<{
  /** The body, between the description and the actions. It scrolls when it is too tall. */
  default?(): unknown;
  /** Buttons, in a row at the end edge. Put the main action last. */
  actions?(): unknown;
}>();

const id = useId();
const labels = useLabels();
const backdrop = useTemplateRef<HTMLDivElement>("backdrop");
const positioner = useTemplateRef<HTMLDivElement>("positioner");
const content = useTemplateRef<HTMLElement>("content");
let opener: HTMLElement | null = null;
let wasOpen = false;
onMounted(() => trackPointerFocus());
watch(
  () => open,
  (isOpen) => {
    if (isOpen && !wasOpen) opener = captureFocusOrigin(content.value);
    wasOpen = isOpen;
  },
  { flush: "sync" },
);
const service = useMachine(
  dialogMachine,
  computed(() => ({
    id,
    ids: { content: appId },
    open,
    onOpenChange: (details: dialog.OpenChangeDetails) => {
      if (!details.open) emit("close");
    },
    dismissable: overlayDismissable({ dismissible, dismissOnPressOutside }),
    // The dialog itself rather than its first field or button: a screen reader then reads the
    // title and the description first. A field that takes the focus as it is drawn keeps it.
    initialFocusEl: () => focusOnOpen(content.value),
    // In WebKit a pointer click on a button leaves focus on document.body, so Zag would have
    // nothing to return to on close unless we supply the control that opened the dialog.
    finalFocusEl: () => focusOnClose(opener, returnFocus),
  })),
);
const api = computed(() => dialog.connect(service, normalizeProps));
const present = usePresence(
  () => api.value.open,
  () => [backdrop.value, positioner.value],
);
</script>

<template>
  <Portal v-if="present">
    <!-- Nothing inside opens an overlay from a control outside it. -->
    <TriggerScope :trigger="null">
      <!-- A press on the scrim keeps the focus in the dialog: a dialog that cannot be dismissed
           stays open, and the focus would go to the page. `data-inert-ignore` keeps the scrim from
           turning inert with the page, which a press goes through. The backdrop and the dialog
           stay shown until their exit animation ends; Zag would hide them as the dialog
           closes. -->
      <div
        v-bind="api.getBackdropProps()"
        data-inert-ignore=""
        ref="backdrop"
        :hidden="false"
        class="acme-drawer__backdrop"
        @mousedown.prevent
      />
      <div v-bind="api.getPositionerProps()" ref="positioner" class="acme-drawer__positioner">
        <section
          v-bind="mergeProps(api.getContentProps(), $attrs)"
          ref="content"
          :hidden="false"
          :data-side="side"
          class="acme-drawer"
        >
          <button
            v-if="dismissible"
            v-bind="api.getCloseTriggerProps()"
            :aria-label="closeLabel ?? labels.close"
            class="acme-drawer__close"
          >
            <span aria-hidden="true">×</span>
          </button>
          <h2 v-bind="api.getTitleProps()" class="acme-drawer__title">{{ title }}</h2>
          <p v-if="description" v-bind="api.getDescriptionProps()" class="acme-drawer__description">
            {{ description }}
          </p>
          <div v-if="slots.default" class="acme-drawer__body"><slot /></div>
          <div v-if="slots.actions" class="acme-drawer__actions"><slot name="actions" /></div>
        </section>
      </div>
    </TriggerScope>
  </Portal>
</template>
