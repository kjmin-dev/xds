<script setup lang="ts">
// A surface that opens beside the control that opens it, for details or a short task that do
// not need the whole screen: a press outside, Escape or its close button closes it, and the
// focus goes back to the trigger. It is a dialog named by its title, and not modal: the page
// stays as it is behind it. Without `open` it keeps its own, from `defaultOpen`.
import { space } from "@acme/tokens";
import { x } from "@acme/tokens/icons";
import {
  focusOnOpen,
  leaveEscapeToFields,
  POPOVER_PARTS,
  type PopoverBaseProps,
  readCssPx,
} from "@acme/ui-core";
import * as popover from "@zag-js/popover";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, useId, useTemplateRef } from "vue";
import { useControllable } from "./controlled.ts";
import IconButton from "./IconButton.vue";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { type TriggerProps, TriggerScope } from "./trigger.ts";

export type PopoverProps = PopoverBaseProps;

// What the app puts on the root (its class, style, id and `data-*` attributes) goes on the
// surface: the root is the trigger and a Teleport, with no element of the popover's own.
defineOptions({ inheritAttrs: false });
// The app's id is the surface's, which Zag names too: the machine is given it, so that the
// trigger points at that id.
const {
  title,
  placement = "bottom",
  closeLabel,
  open: given,
  defaultOpen = false,
  id: appId,
} = defineProps<PopoverProps & { id?: string }>();
// `v-model:open`, written out rather than with defineModel: see useControllable. `openChange`
// is the same change for an app that listens with `@open-change`, as the other libraries'
// `onOpenChange`.
const emit = defineEmits<{ "update:open": [open: boolean]; openChange: [open: boolean] }>();
defineSlots<{
  /** The control that opens it: a Button or an IconButton. */
  trigger(): unknown;
  /** What it holds: a few lines of text, a short form, actions. */
  default?(): unknown;
}>();

const labels = useLabels();
const { value: open, set } = useControllable<boolean | undefined>(
  "open",
  () => given,
  () => defaultOpen,
  (next) => {
    emit("update:open", next ?? false);
    emit("openChange", next ?? false);
  },
);
const content = useTemplateRef<HTMLElement>("content");
const id = useId();
const service = useMachine(
  popover.machine,
  computed(() => ({
    id,
    ids: { content: appId },
    open: open.value ?? false,
    onOpenChange: (details: popover.OpenChangeDetails) => set(details.open),
    positioning: { placement, gutter: readCssPx(null, "--acme-space-1", space[1]) },
    onEscapeKeyDown: leaveEscapeToFields,
    // The surface itself rather than its first control: a screen reader then reads the title
    // first, and the close button is the next stop.
    initialFocusEl: () => focusOnOpen(content.value),
  })),
);
const api = computed(() => popover.connect(service, normalizeProps));
// Added to the control's own class; the trigger looks pressed while it is open.
const trigger = computed(
  () => mergeProps(api.value.getTriggerProps(), { class: POPOVER_PARTS.trigger }) as TriggerProps,
);
const present = usePresence(
  () => api.value.open,
  () => [content.value],
);
</script>

<template>
  <TriggerScope :trigger="trigger" :merge="mergeProps"><slot name="trigger" /></TriggerScope>
  <Portal v-if="present">
    <!-- Nothing inside opens an overlay from a control outside it. -->
    <TriggerScope :trigger="null">
      <div v-bind="api.getPositionerProps()" :class="POPOVER_PARTS.positioner">
        <!-- Shown until its exit animation ends; Zag would hide it as it closes. -->
        <section
          v-bind="mergeProps(api.getContentProps(), $attrs)"
          ref="content"
          :hidden="false"
          class="acme-popover"
        >
          <div :class="POPOVER_PARTS.header">
            <h2 v-bind="api.getTitleProps()" :class="POPOVER_PARTS.title">{{ title }}</h2>
            <IconButton
              :icon="x"
              :label="closeLabel ?? labels.close"
              variant="ghost"
              size="sm"
              :class="POPOVER_PARTS.close"
              @press="api.setOpen(false)"
            />
          </div>
          <div v-if="$slots.default" :class="POPOVER_PARTS.body"><slot /></div>
        </section>
      </div>
    </TriggerScope>
  </Portal>
</template>
