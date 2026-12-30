<script setup lang="ts">
// A viewer over the whole window for pictures, one at a time. It is a modal dialog named by the
// picture's `alt`. The controls and the arrow keys go through the items and stop at both ends.
import { chevronLeft, chevronRight, x } from "@acme/tokens/icons";
import {
  captureFocusOrigin,
  clampLightboxIndex,
  dialogMachine,
  LIGHTBOX_PARTS,
  type LightboxBaseProps,
  leaveEscapeToFields,
  lightboxKeyIndex,
  rootPart,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onMounted, ref, useId, useTemplateRef, watch } from "vue";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { TriggerScope } from "./trigger.ts";

export type { LightboxItem } from "@acme/ui-core";
export type LightboxProps = LightboxBaseProps;

// What the app puts on the root goes on the viewer: the Teleport, its root, has no element.
defineOptions({ inheritAttrs: false });
// The app's id is the viewer's, which Zag names too: the machine is given it, so that what points
// at the viewer points at that id.
const {
  open,
  items,
  index: given,
  closeLabel,
  previousLabel,
  nextLabel,
  id: appId,
} = defineProps<LightboxProps & { id?: string }>();
const emit = defineEmits<{
  indexChange: [index: number];
  /** With false on Escape, on a press beside the viewer and by its close control. */
  openChange: [open: boolean];
}>();

const id = useId();
const captionId = `${id}-caption`;
const labels = useLabels();
const backdrop = useTemplateRef<HTMLDivElement>("backdrop");
const positioner = useTemplateRef<HTMLDivElement>("positioner");
const viewer = useTemplateRef<HTMLElement>("viewer");
let opener: HTMLElement | null = null;
// The item that is zoomed, so that another one never starts so.
const zoomed = ref<string>();

const index = computed(() => clampLightboxIndex(given, items.length));
const current = computed(() => items[index.value]);
const shown = computed(() => open && current.value !== undefined);
const first = computed(() => index.value === 0);
const last = computed(() => index.value >= items.length - 1);
const isZoomed = computed(() => zoomed.value !== undefined && zoomed.value === current.value?.id);

onMounted(() => trackPointerFocus());
watch(
  shown,
  (isOpen) => {
    if (!isOpen) return;
    opener = captureFocusOrigin(viewer.value);
    zoomed.value = undefined;
  },
  { flush: "sync" },
);
const service = useMachine(
  dialogMachine,
  computed(() => ({
    id,
    ids: { content: appId },
    "aria-label": current.value?.alt,
    open: shown.value,
    onOpenChange: (details: dialog.OpenChangeDetails) => {
      if (!details.open) emit("openChange", false);
    },
    dismissable: leaveEscapeToFields,
    // The viewer itself: a screen reader then reads what the picture is, and the arrow keys work.
    initialFocusEl: () => viewer.value,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener?.isConnected ? opener : null),
  })),
);
const api = computed(() => dialog.connect(service, normalizeProps));
const present = usePresence(
  () => api.value.open,
  () => [backdrop.value, positioner.value],
);

const onKeyDown = (event: KeyboardEvent) => {
  const next = lightboxKeyIndex(event, index.value, items.length);
  if (next === undefined) return;
  event.preventDefault();
  emit("indexChange", next);
};
</script>

<template>
  <Portal v-if="present && current">
    <!-- Nothing inside opens an overlay from a control outside it. -->
    <TriggerScope :trigger="null">
      <!-- The scrim and the viewer stay shown through their exit animation; Zag would hide them as
           the viewer closes. -->
      <div
        v-bind="api.getBackdropProps()"
        ref="backdrop"
        :hidden="false"
        :class="LIGHTBOX_PARTS.backdrop"
      />
      <div v-bind="api.getPositionerProps()" ref="positioner" :class="LIGHTBOX_PARTS.positioner">
        <section
          v-bind="mergeProps(api.getContentProps(), $attrs)"
          ref="viewer"
          :hidden="false"
          :aria-describedby="current.caption ? captionId : undefined"
          :class="rootPart('Lightbox')"
          @keydown="onKeyDown"
        >
          <div :class="LIGHTBOX_PARTS.header">
            <span :class="LIGHTBOX_PARTS.counter">{{ index + 1 }} / {{ items.length }}</span>
            <div :class="LIGHTBOX_PARTS.controls">
              <button
                type="button"
                :class="LIGHTBOX_PARTS.zoom"
                :aria-pressed="isZoomed"
                @click="zoomed = isZoomed ? undefined : current.id"
              >
                {{ labels.zoom }}
              </button>
              <button
                v-bind="api.getCloseTriggerProps()"
                type="button"
                :class="LIGHTBOX_PARTS.close"
                :aria-label="closeLabel ?? labels.close"
              >
                <Icon :icon="x" size="sm" />
              </button>
            </div>
          </div>
          <div :class="LIGHTBOX_PARTS.stage">
            <!-- At an end it only says that it is disabled: the native attribute would drop the
                 focus of the person who has just pressed it. -->
            <button
              type="button"
              :class="LIGHTBOX_PARTS.prev"
              :aria-label="previousLabel ?? labels.previousSlide"
              :aria-disabled="first"
              @click="first || emit('indexChange', index - 1)"
            >
              <Icon :icon="chevronLeft" size="sm" />
            </button>
            <!-- Says the next picture as it comes: each is an element of its own. -->
            <div :class="LIGHTBOX_PARTS.mediaWrap" aria-live="polite" :data-zoomed="isZoomed">
              <img
                v-if="current.src"
                :key="current.id"
                :src="current.src"
                :alt="current.alt"
                :class="LIGHTBOX_PARTS.image"
              />
              <div v-else :key="`${current.id} text`" :class="LIGHTBOX_PARTS.placeholder">
                {{ current.alt }}
              </div>
            </div>
            <button
              type="button"
              :class="LIGHTBOX_PARTS.next"
              :aria-label="nextLabel ?? labels.nextSlide"
              :aria-disabled="last"
              @click="last || emit('indexChange', index + 1)"
            >
              <Icon :icon="chevronRight" size="sm" />
            </button>
          </div>
          <p v-if="current.caption" :id="captionId" :class="LIGHTBOX_PARTS.caption">
            {{ current.caption }}
          </p>
        </section>
      </div>
    </TriggerScope>
  </Portal>
</template>
