<script setup lang="ts">
import { chevronLeft, chevronRight } from "@acme/tokens/icons";
import { type CarouselBaseProps, carouselOptions, carouselMachine } from "@acme/ui-core";
import * as machine from "@zag-js/carousel";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, getCurrentInstance, useId, type VNodeChild, useTemplateRef } from "vue";
import { useDirection } from "./direction.ts";
import Icon from "./Icon.vue";
import { useLabels } from "./labels.ts";
export type { CarouselItem } from "@acme/ui-core";
export type CarouselProps = CarouselBaseProps<VNodeChild>;
const props = withDefaults(defineProps<CarouselProps>(), {
  showIndicators: true,
  showControls: true,
});
const emit = defineEmits<{ "update:index": [index: number]; indexChange: [index: number] }>();
const id = useId();
const instance = getCurrentInstance();
const labels = useLabels();
const Slide = (p: { content: VNodeChild }) => p.content;
const root = useTemplateRef<HTMLDivElement>("root");
const direction = useDirection(root);
const service = useMachine(
  carouselMachine,
  computed(() => ({
    id,
    ...carouselOptions(props, labels.value, instance?.vnode.props ?? {}),
    dir: direction.value,
    onPageChange: (details: machine.PageChangeDetails) => {
      emit("update:index", details.page);
      emit("indexChange", details.page);
    },
  })),
);
const api = computed(() => machine.connect(service, normalizeProps));
</script>
<template>
  <div
    ref="root"
    v-bind="api.getRootProps()"
    class="acme-carousel"
    role="region"
    :aria-roledescription="undefined"
    :aria-label="label"
  >
    <div v-bind="api.getItemGroupProps()" class="acme-carousel__slides">
      <div
        v-for="(item, index) in items"
        :key="item.id"
        v-bind="api.getItemProps({ index })"
        :aria-roledescription="undefined"
        :inert="!api.isInView(index)"
        class="acme-carousel__slide"
      >
        <Slide :content="item.content" />
      </div>
    </div>
    <div v-if="showControls !== false" class="acme-carousel__controls">
      <button type="button" v-bind="api.getPreviousTriggerProps()" class="acme-carousel__step">
        <Icon :icon="chevronLeft" size="sm" /></button
      ><button type="button" v-bind="api.getNextTriggerProps()" class="acme-carousel__step">
        <Icon :icon="chevronRight" size="sm" />
      </button>
    </div>
    <div
      v-if="showIndicators !== false"
      v-bind="api.getIndicatorGroupProps()"
      class="acme-carousel__indicators"
    >
      <button
        type="button"
        v-for="(item, index) in items"
        :key="item.id"
        v-bind="api.getIndicatorProps({ index })"
        :aria-label="item.label"
        :aria-current="index === api.page ? 'true' : undefined"
        class="acme-carousel__indicator"
      />
    </div>
  </div>
</template>
