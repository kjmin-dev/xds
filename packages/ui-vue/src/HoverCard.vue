<script setup lang="ts">
import {
  closeHoverCardWithFocus,
  enterHoverCard,
  hoverCardTriggerProps,
  hoverCardOptions,
  type HoverCardBaseProps,
  leaveHoverCard,
} from "@acme/ui-core";
import * as hoverCard from "@zag-js/hover-card";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, useId, useTemplateRef, watch } from "vue";
import { useControllable } from "./controlled.ts";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { type TriggerProps, TriggerScope } from "./trigger.ts";

export type HoverCardProps = HoverCardBaseProps;

// What the app puts on the root (its class, style, id and `data-*` attributes) goes on the
// surface: the root is the trigger and a Teleport, with no element of the hover card's own.
defineOptions({ inheritAttrs: false });
// The app's id is the surface's, which Zag names too: the machine is given it, so that the
// trigger points at that id.
const {
  openDelay,
  placement = "bottom",
  closeDelay,
  open: given,
  defaultOpen = false,
  id: appId,
} = defineProps<HoverCardProps & { id?: string }>();
// `v-model:open`, written out rather than with defineModel: see useControllable. `openChange`
// is the same change for an app that listens with `@open-change`, as the other libraries'
// `onOpenChange`.
const emit = defineEmits<{ "update:open": [open: boolean]; openChange: [open: boolean] }>();
defineSlots<{
  /** The control that opens it: a Button, an IconButton or a Link. */
  trigger(): unknown;
  /** What it holds: a few lines of text, a short form, actions. */
  default?(): unknown;
}>();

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
  hoverCard.machine,
  computed(() => ({
    id,
    ids: { content: appId },
    open: open.value ?? false,
    ...hoverCardOptions({ placement, openDelay, closeDelay }, appId ?? `${id}:content`, set),
  })),
);
const api = computed(() => hoverCard.connect(service, normalizeProps));
// The class is added to the control's own and changes nothing of its look: a hover card opens
// without a press.
const trigger = computed(
  () =>
    mergeProps(api.value.getTriggerProps(), {
      class: "acme-hover-card__trigger",
      ...hoverCardTriggerProps(appId ?? `${id}:content`, api.value.open),
      onKeydown: enterHoverCard,
    }) as TriggerProps,
);
watch(
  () => (api.value.open ? (appId ?? `${id}:content`) : undefined),
  (openId, _, onCleanup) => {
    if (openId) onCleanup(closeHoverCardWithFocus(openId, () => set(false)));
  },
  { immediate: true, flush: "post" },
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
      <div v-bind="api.getPositionerProps()" class="acme-hover-card__positioner">
        <!-- Shown until its exit animation ends; Zag would hide it as it closes. -->
        <section
          v-bind="mergeProps(api.getContentProps(), { onKeydown: leaveHoverCard }, $attrs)"
          ref="content"
          :hidden="false"
          class="acme-hover-card"
        >
          <slot />
        </section>
      </div>
    </TriggerScope>
  </Portal>
</template>
