<script setup lang="ts">
// A walk through a screen, a step at a time: the page is dimmed but for the element a step is
// about, and a card beside it says what it is. The card is a modal dialog named by the step's
// title. A press on the page changes nothing, so that a tour is not lost to one.
import {
  captureFocusOrigin,
  clampTourStep,
  countLabel,
  dialogMachine,
  followTourTarget,
  overlayDismissable,
  rootPart,
  TOUR_PARTS,
  type TourBaseProps,
  trackPointerFocus,
} from "@acme/ui-core";
import * as dialog from "@zag-js/dialog";
import { mergeProps, normalizeProps, useMachine } from "@zag-js/vue";
import { computed, onMounted, useId, useTemplateRef, watch } from "vue";
import Button from "./Button.vue";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";
import { usePresence } from "./presence.ts";
import { TriggerScope } from "./trigger.ts";

export type { TourStep } from "@acme/ui-core";
export type TourProps = TourBaseProps;

// What the app puts on the root goes on the card: the Teleport, its root, has no element.
defineOptions({ inheritAttrs: false });
// The app's id is the card's, which Zag names too: the machine is given it, so that what points
// at the card points at that id.
const {
  open,
  steps,
  currentStep,
  skipLabel,
  previousLabel,
  nextLabel,
  finishLabel,
  id: appId,
} = defineProps<TourProps & { id?: string }>();
const emit = defineEmits<{
  stepChange: [step: number];
  /** With false as the tour is skipped, with Escape too, or finished. */
  openChange: [open: boolean];
  complete: [];
}>();

const id = useId();
const counterId = `${id}-counter`;
const descriptionId = `${id}-description`;
const labels = useLabels();
const backdrop = useTemplateRef<HTMLDivElement>("backdrop");
const light = useTemplateRef<HTMLDivElement>("light");
const place = useTemplateRef<HTMLDivElement>("place");
const card = useTemplateRef<HTMLElement>("card");
let opener: HTMLElement | null = null;

const index = computed(() => clampTourStep(currentStep, steps.length));
const step = computed(() => steps[index.value]);
const shown = computed(() => open && step.value !== undefined);
const last = computed(() => index.value >= steps.length - 1);

onMounted(() => trackPointerFocus());
watch(
  shown,
  (isOpen) => {
    if (isOpen) opener = captureFocusOrigin(card.value);
  },
  { flush: "sync" },
);
const service = useMachine(
  dialogMachine,
  computed(() => ({
    id,
    ids: { content: appId, description: descriptionId },
    open: shown.value,
    onOpenChange: (details: dialog.OpenChangeDetails) => {
      if (!details.open) emit("openChange", false);
    },
    dismissable: overlayDismissable({ dismissOnPressOutside: false }),
    // The card itself: a screen reader then reads the step's title and text first.
    initialFocusEl: () => card.value,
    // As Dialog's: WebKit leaves no focus on the control a pointer pressed.
    finalFocusEl: () => (opener?.isConnected ? opener : null),
  })),
);
const api = computed(() => dialog.connect(service, normalizeProps));
const present = usePresence(
  () => api.value.open,
  () => [backdrop.value, place.value],
);
// Once the step is drawn and before it is painted, so that the card is not seen where the last
// step had it.
watch(
  [shown, place, light, () => step.value?.target, () => step.value?.id],
  ([isOpen, at, lit, target], _, onCleanup) => {
    if (isOpen && at && lit) onCleanup(followTourTarget(target, at, lit));
  },
  { flush: "post", immediate: true },
);

const forward = () => {
  if (!last.value) {
    emit("stepChange", index.value + 1);
    return;
  }
  emit("complete");
  emit("openChange", false);
};
</script>

<template>
  <Portal v-if="present && step">
    <!-- Nothing inside opens an overlay from a control outside it. -->
    <TriggerScope :trigger="null">
      <!-- The scrim, with the light as the hole in it. A press on it keeps the focus in the card:
           `data-inert-ignore` keeps it from turning inert with the page, which a press goes
           through. The scrim and the card stay shown through their exit animation; Zag would
           hide them as the tour closes. -->
      <div
        v-bind="api.getBackdropProps()"
        data-inert-ignore=""
        ref="backdrop"
        :hidden="false"
        :class="TOUR_PARTS.backdrop"
        @mousedown.prevent
      >
        <div ref="light" :class="TOUR_PARTS.light" />
      </div>
      <div v-bind="api.getPositionerProps()" :class="TOUR_PARTS.positioner">
        <div ref="place" :class="TOUR_PARTS.place">
          <section
            v-bind="mergeProps(api.getContentProps(), $attrs)"
            ref="card"
            :hidden="false"
            :aria-describedby="`${counterId} ${descriptionId}`"
            :class="rootPart('Tour')"
          >
            <div :class="TOUR_PARTS.header">
              <h2 v-bind="api.getTitleProps()" :class="TOUR_PARTS.title">{{ step.title }}</h2>
              <span :id="counterId" :class="TOUR_PARTS.counter">
                <span aria-hidden="true">{{ index + 1 }} / {{ steps.length }}</span>
                <span class="sr-only">
                  {{ countLabel(labels.stepProgress, index, steps.length) }}
                </span>
              </span>
            </div>
            <p v-bind="api.getDescriptionProps()" :class="TOUR_PARTS.description">
              {{ step.description }}
            </p>
            <div :class="TOUR_PARTS.footer">
              <Button
                variant="ghost"
                size="sm"
                :class="TOUR_PARTS.skip"
                @press="emit('openChange', false)"
              >
                {{ skipLabel ?? labels.skip }}
              </Button>
              <div :class="TOUR_PARTS.nav">
                <Button
                  variant="secondary"
                  size="sm"
                  :class="TOUR_PARTS.previous"
                  :disabled="index === 0"
                  @press="emit('stepChange', index - 1)"
                >
                  {{ previousLabel ?? labels.back }}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  :class="last ? TOUR_PARTS.finish : TOUR_PARTS.next"
                  @press="forward"
                >
                  {{ last ? (finishLabel ?? labels.finish) : (nextLabel ?? labels.next) }}
                </Button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </TriggerScope>
  </Portal>
</template>
