<script setup lang="ts">
// What Tooltip draws, at any placement: a collapsed Sidebar names its icons at their end edge,
// on the side of the content, where they do not cover their neighbours. Only for this
// package's own components: the index does not export it.
import { motion, space } from "@acme/tokens";
import {
  readCssMs,
  readCssPx,
  tooltipClass,
  tooltipStyle,
  tooltipVariantAttributes,
  type TooltipVariantStyle,
} from "@acme/ui-core";
import * as tooltip from "@zag-js/tooltip";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, useId, useTemplateRef } from "vue";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { type TriggerProps, TriggerScope } from "./trigger.ts";

// What a Tooltip is given for its root (its class, style, id and `data-*` attributes) goes on the
// tooltip itself: the root is the control it describes and a Teleport.
defineOptions({ inheritAttrs: false });
// The app's id is the tooltip's, which Zag names too: the machine is given it, so that the
// control it describes points at that id.
const {
  variant,
  label,
  shortcut,
  placement,
  id: appId,
} = defineProps<{
  variant?: TooltipVariantStyle | undefined;
  label: string;
  shortcut?: string | undefined;
  placement: tooltip.Placement;
  id?: string | undefined;
}>();
defineSlots<{ default(): unknown }>();

const id = useId();
const service = useMachine(
  tooltip.machine,
  computed(() => ({
    id,
    ids: { content: appId },
    openDelay: readCssMs(
      null,
      "--acme-motion-duration-tooltip-delay",
      motion.duration.tooltipDelay,
    ),
    closeDelay: 0,
    // The pointer can go from the control onto the tooltip, and it stays while the pointer is
    // there: whoever enlarges the screen reads it by moving over it (WCAG 1.4.13).
    interactive: true,
    // It stays and follows its control when the page scrolls, for as long as the control keeps
    // focus or the pointer. Tabbing to a control out of view scrolls the page, and a tooltip
    // closed by that scroll would never show for it.
    closeOnScroll: false,
    positioning: { placement, gutter: readCssPx(null, "--acme-space-1", space[1]) },
  })),
);
const api = computed(() => tooltip.connect(service, normalizeProps));
const trigger = computed(() => api.value.getTriggerProps() as TriggerProps);
const content = useTemplateRef<HTMLDivElement>("content");
const present = usePresence(
  () => api.value.open,
  () => [content.value],
);
</script>

<template>
  <TriggerScope :trigger="trigger" :merge="mergeProps"><slot /></TriggerScope>
  <Portal v-if="present">
    <TriggerScope :trigger="null">
      <div v-bind="api.getPositionerProps()" class="acme-tooltip__positioner">
        <!-- Shown until its exit animation ends; Zag would hide it as it closes. -->
        <div
          v-bind="{
            ...mergeProps(api.getContentProps(), $attrs),
            ...tooltipVariantAttributes(variant),
          }"
          ref="content"
          :hidden="false"
          :class="tooltipClass(variant)"
          :style="tooltipStyle(variant)"
        >
          {{ label }}<kbd v-if="shortcut" class="acme-tooltip__shortcut">{{ shortcut }}</kbd>
        </div>
      </div>
    </TriggerScope>
  </Portal>
</template>
