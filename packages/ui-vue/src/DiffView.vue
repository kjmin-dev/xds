<script setup lang="ts">
import {
  DIFF_VIEW_PARTS,
  type DiffViewBaseProps,
  diffLinePrefix,
  diffLineType,
  diffStats,
  keepScrollInReach,
  rootPart,
  splitDiffRows,
} from "@acme/ui-core";
import { computed, useTemplateRef, watch } from "vue";
import { useDefaults } from "./defaults.ts";

export type { DiffLine, DiffLineType, DiffSplitRow, DiffViewLayout } from "@acme/ui-core";

export type DiffViewProps = DiffViewBaseProps;

const props = withDefaults(defineProps<DiffViewProps>(), {
  filename: undefined,
  layout: undefined,
  showLineNumbers: true,
});

const options = useDefaults("DiffView", () => ({ layout: props.layout }));
const resolvedLayout = computed(() => options.value.layout ?? "unified");
const stats = computed(() => diffStats(props.lines));
const splitRows = computed(() =>
  resolvedLayout.value === "split" ? splitDiffRows(props.lines) : [],
);
const body = useTemplateRef<HTMLDivElement>("body");
watch(
  body,
  (element, _, onCleanup) => {
    if (element) onCleanup(keepScrollInReach(element, element.parentElement));
  },
  { flush: "post" },
);
</script>

<template>
  <div
    role="region"
    :aria-label="label"
    :class="rootPart('DiffView')"
    :data-layout="resolvedLayout"
  >
    <div v-if="filename || stats.added > 0 || stats.removed > 0" :class="DIFF_VIEW_PARTS.header">
      <span :class="DIFF_VIEW_PARTS.filename">{{ filename ?? label }}</span>
      <span :class="DIFF_VIEW_PARTS.stats">
        <span :class="DIFF_VIEW_PARTS.addedStat">+{{ stats.added }}</span>
        <span :class="DIFF_VIEW_PARTS.removedStat">-{{ stats.removed }}</span>
      </span>
    </div>
    <div ref="body" :class="DIFF_VIEW_PARTS.body">
      <template v-if="resolvedLayout === 'unified'">
        <div
          v-for="(line, index) in lines"
          :key="index"
          :class="DIFF_VIEW_PARTS.line"
          :data-type="diffLineType(line.type)"
        >
          <template v-if="showLineNumbers">
            <span :class="DIFF_VIEW_PARTS.gutter" aria-hidden="true">
              {{ line.oldLine ?? "" }}
            </span>
            <span :class="DIFF_VIEW_PARTS.gutter" aria-hidden="true">
              {{ line.newLine ?? "" }}
            </span>
          </template>
          <span :class="DIFF_VIEW_PARTS.prefix">{{ diffLinePrefix(line.type) }}</span>
          <span :class="DIFF_VIEW_PARTS.content">{{ line.content }}</span>
        </div>
      </template>
      <template v-else>
        <div v-for="(row, index) in splitRows" :key="index" :class="DIFF_VIEW_PARTS.splitRow">
          <div :class="DIFF_VIEW_PARTS.splitCell" :data-type="row.left?.type ?? 'empty'">
            <span v-if="showLineNumbers" :class="DIFF_VIEW_PARTS.gutter" aria-hidden="true">
              {{ row.left?.oldLine ?? "" }}
            </span>
            <span :class="DIFF_VIEW_PARTS.prefix">
              {{ row.left ? diffLinePrefix(row.left.type) : " " }}
            </span>
            <span :class="DIFF_VIEW_PARTS.content">{{ row.left?.content ?? "" }}</span>
          </div>
          <div :class="DIFF_VIEW_PARTS.splitCell" :data-type="row.right?.type ?? 'empty'">
            <span v-if="showLineNumbers" :class="DIFF_VIEW_PARTS.gutter" aria-hidden="true">
              {{ row.right?.newLine ?? "" }}
            </span>
            <span :class="DIFF_VIEW_PARTS.prefix">
              {{ row.right ? diffLinePrefix(row.right.type) : " " }}
            </span>
            <span :class="DIFF_VIEW_PARTS.content">{{ row.right?.content ?? "" }}</span>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
