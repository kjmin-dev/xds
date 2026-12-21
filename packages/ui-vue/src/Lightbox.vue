<script setup lang="ts">
import { chevronLeft, chevronRight, x } from "@acme/tokens/icons";
import {
  clampLightboxIndex,
  LIGHTBOX_PARTS,
  type LightboxBaseProps,
  rootPart,
} from "@acme/ui-core";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
import Portal from "./Portal.vue";

export type { LightboxItem } from "@acme/ui-core";
export type LightboxProps = LightboxBaseProps;

defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<LightboxProps>(), {
  index: 0,
  closeLabel: undefined,
  previousLabel: undefined,
  nextLabel: undefined,
});
const emit = defineEmits<{
  indexChange: [index: number];
  openChange: [open: boolean];
}>();

const labels = useLabels();
const zoomed = ref(false);
const safeIndex = computed(() => clampLightboxIndex(props.index, props.items.length));
const current = computed(() => props.items[safeIndex.value]);
const canPrev = computed(() => safeIndex.value > 0);
const canNext = computed(() => safeIndex.value < props.items.length - 1);

const onKeyDown = (event: KeyboardEvent) => {
  if (event.key === "Escape") {
    event.preventDefault();
    emit("openChange", false);
  } else if (event.key === "ArrowLeft" && canPrev.value) {
    event.preventDefault();
    zoomed.value = false;
    emit("indexChange", safeIndex.value - 1);
  } else if (event.key === "ArrowRight" && canNext.value) {
    event.preventDefault();
    zoomed.value = false;
    emit("indexChange", safeIndex.value + 1);
  }
};

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      window.addEventListener("keydown", onKeyDown);
    } else {
      window.removeEventListener("keydown", onKeyDown);
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeyDown);
});

const goPrev = () => {
  zoomed.value = false;
  emit("indexChange", safeIndex.value - 1);
};

const goNext = () => {
  zoomed.value = false;
  emit("indexChange", safeIndex.value + 1);
};
</script>

<template>
  <Portal v-if="open && current">
    <div v-bind="$attrs" :class="rootPart('Lightbox')">
      <div :class="LIGHTBOX_PARTS.backdrop" aria-hidden="true" @click="emit('openChange', false)" />
      <div role="dialog" aria-modal="true" :aria-label="current.alt" :class="LIGHTBOX_PARTS.dialog">
        <div :class="LIGHTBOX_PARTS.header">
          <span :class="LIGHTBOX_PARTS.counter">{{ safeIndex + 1 }} / {{ items.length }}</span>
          <div :class="LIGHTBOX_PARTS.controls">
            <button
              type="button"
              :class="LIGHTBOX_PARTS.zoom"
              :aria-pressed="zoomed"
              @click="zoomed = !zoomed"
            >
              {{ labels.zoom }}
            </button>
            <button
              type="button"
              :class="LIGHTBOX_PARTS.close"
              :aria-label="closeLabel ?? labels.close"
              @click="emit('openChange', false)"
            >
              <Icon :icon="x" size="sm" />
            </button>
          </div>
        </div>
        <div :class="LIGHTBOX_PARTS.stage">
          <button
            type="button"
            :class="LIGHTBOX_PARTS.prev"
            :aria-label="previousLabel ?? labels.previousSlide"
            :disabled="!canPrev"
            @click="goPrev"
          >
            <Icon :icon="chevronLeft" size="sm" />
          </button>
          <div :class="LIGHTBOX_PARTS.mediaWrap">
            <img
              v-if="current.src"
              :src="current.src"
              :alt="current.alt"
              :class="LIGHTBOX_PARTS.image"
              :data-zoomed="zoomed ? 'true' : 'false'"
            />
            <div
              v-else
              :class="LIGHTBOX_PARTS.placeholder"
              :data-zoomed="zoomed ? 'true' : 'false'"
            >
              {{ current.alt }}
            </div>
          </div>
          <button
            type="button"
            :class="LIGHTBOX_PARTS.next"
            :aria-label="nextLabel ?? labels.nextSlide"
            :disabled="!canNext"
            @click="goNext"
          >
            <Icon :icon="chevronRight" size="sm" />
          </button>
        </div>
        <p v-if="current.caption" :class="LIGHTBOX_PARTS.caption">{{ current.caption }}</p>
      </div>
    </div>
  </Portal>
</template>
