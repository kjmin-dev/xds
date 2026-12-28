<script setup lang="ts">
import { splitterOptions, type SplitterBaseProps } from "@acme/ui-core";
import * as splitter from "@zag-js/splitter";
import { useMachine, normalizeProps } from "@zag-js/vue";
import { computed, getCurrentInstance, useId, type VNodeChild, useTemplateRef } from "vue";
import { useDirection } from "./direction.ts";
import { useLabels } from "./labels.ts";
export type { SplitterPanel } from "@acme/ui-core";
export type SplitterProps = SplitterBaseProps<VNodeChild>;
const props = defineProps<SplitterProps>();
const emit = defineEmits<{ "update:sizes": [sizes: number[]]; sizesChange: [sizes: number[]] }>();
const labels = useLabels();
const instance = getCurrentInstance();
const id = useId();
const root = useTemplateRef<HTMLDivElement>("root");
const direction = useDirection(root);
const service = useMachine(
  splitter.machine,
  computed(() => ({
    id,
    ...splitterOptions(props, instance?.vnode.props ?? {}),
    dir: direction.value,
    onResize: (d: splitter.ResizeDetails) => {
      emit("update:sizes", d.size);
      emit("sizesChange", d.size);
    },
  })),
);
const api = computed(() => splitter.connect(service, normalizeProps));
const PanelContent = (p: { content: VNodeChild }) => p.content;
</script>
<template>
  <div
    ref="root"
    v-bind="api.getRootProps()"
    role="group"
    :aria-label="label"
    class="acme-splitter"
  >
    <template v-for="(panel, i) in panels" :key="panel.id">
      <div
        v-bind="api.getPanelProps({ id: encodeURIComponent(panel.id) })"
        class="acme-splitter__panel"
      >
        <PanelContent :content="panel.children" />
      </div>
      <div
        v-if="panels[i + 1]"
        v-bind="
          api.getResizeTriggerProps({
            id: `${encodeURIComponent(panel.id)}:${encodeURIComponent(panels[i + 1]!.id)}`,
          })
        "
        :aria-label="labels.resizePane"
        class="acme-splitter__handle"
      />
    </template>
  </div>
</template>
