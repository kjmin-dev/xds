<script setup lang="ts">
import {
  CHART_PARTS,
  CHART_VIEW_WIDTH,
  type ChartBaseProps,
  chartAreaPoints,
  chartBarRects,
  chartColorIndex,
  chartDomain,
  chartLinePoints,
  chartPieSlices,
  rootPart,
} from "@acme/ui-core";
import { computed } from "vue";
import { useDefaults } from "./defaults.ts";

export type { ChartColorIndex, ChartSeries, ChartVariant } from "@acme/ui-core";
export type ChartProps = ChartBaseProps;

const props = withDefaults(defineProps<ChartProps>(), {
  height: 220,
  showGrid: true,
  showLegend: true,
  showAxis: true,
});

const defaults = useDefaults("Chart", () => ({ variant: props.variant }), { variant: "line" });
const variant = computed(() => defaults.value.variant);
const isCircular = computed(() => variant.value === "pie" || variant.value === "donut");
const viewW = computed(() => (isCircular.value ? props.height : CHART_VIEW_WIDTH));
const domain = computed(() => chartDomain(props.series));
const padLeft = computed(() => (props.showAxis ? 36 : 8));
const padRight = 12;
const padTop = 12;
const padBottom = computed(() => (props.showAxis ? 24 : 8));
const innerW = computed(() => Math.max(1, viewW.value - padLeft.value - padRight));
const innerH = computed(() => Math.max(1, props.height - padTop - padBottom.value));
const bars = computed(() =>
  variant.value === "bar"
    ? chartBarRects(
        props.series,
        domain.value,
        viewW.value,
        props.height,
        padLeft.value,
        padRight,
        padTop,
        padBottom.value,
      )
    : [],
);
const slices = computed(() => {
  if (!isCircular.value) return [];
  const radius = Math.max(20, props.height / 2 - 12);
  return chartPieSlices(
    props.series,
    props.categories,
    viewW.value / 2,
    props.height / 2,
    radius,
    variant.value === "donut" ? radius * 0.55 : 0,
  );
});
</script>

<template>
  <figure :aria-label="label" :data-variant="variant" :class="rootPart('Chart')">
    <svg
      :class="CHART_PARTS.svg"
      :viewBox="`0 0 ${viewW} ${height}`"
      :height="height"
      aria-hidden="true"
    >
      <template v-if="!isCircular && showGrid">
        <line
          v-for="(_tick, idx) in domain.ticks"
          :key="`g-${idx}`"
          :class="CHART_PARTS.grid"
          :x1="padLeft"
          :x2="viewW - padRight"
          :y1="padTop + (1 - idx / Math.max(1, domain.ticks.length - 1)) * innerH"
          :y2="padTop + (1 - idx / Math.max(1, domain.ticks.length - 1)) * innerH"
        />
      </template>

      <template v-if="!isCircular && showAxis">
        <text
          v-for="(tick, idx) in domain.ticks"
          :key="`y-${idx}`"
          :class="CHART_PARTS.axis"
          :x="padLeft - 6"
          :y="padTop + (1 - idx / Math.max(1, domain.ticks.length - 1)) * innerH + 4"
          text-anchor="end"
          v-text="tick"
        />
        <text
          v-for="(cat, idx) in categories ?? []"
          :key="`x-${idx}`"
          :class="CHART_PARTS.axis"
          :x="
            (categories ?? []).length === 1
              ? padLeft + innerW / 2
              : padLeft + (idx / ((categories ?? []).length - 1)) * innerW
          "
          :y="height - 6"
          text-anchor="middle"
          v-text="cat"
        />
      </template>

      <template v-if="variant === 'area'">
        <polygon
          v-for="(s, idx) in series"
          :key="`area-${s.id}`"
          :class="CHART_PARTS.area"
          :data-color="chartColorIndex(s, idx)"
          :points="
            chartAreaPoints(s.data, domain, viewW, height, padLeft, padRight, padTop, padBottom)
          "
        />
      </template>

      <template v-if="variant === 'line' || variant === 'area'">
        <polyline
          v-for="(s, idx) in series"
          :key="`line-${s.id}`"
          :class="CHART_PARTS.line"
          :data-color="chartColorIndex(s, idx)"
          :points="
            chartLinePoints(s.data, domain, viewW, height, padLeft, padRight, padTop, padBottom)
          "
        />
      </template>

      <template v-if="variant === 'bar'">
        <rect
          v-for="bar in bars"
          :key="`bar-${bar.seriesIndex}-${bar.valueIndex}`"
          :class="CHART_PARTS.bar"
          :data-color="bar.colorIndex"
          :x="bar.x"
          :y="bar.y"
          :width="bar.width"
          :height="bar.height"
        />
      </template>

      <template v-if="isCircular">
        <path
          v-for="(slice, idx) in slices"
          :key="`slice-${idx}`"
          :class="CHART_PARTS.slice"
          :data-color="slice.colorIndex"
          :d="slice.path"
        />
      </template>
    </svg>

    <figcaption v-if="showLegend" :class="CHART_PARTS.legend">
      <template v-if="isCircular">
        <span v-for="(slice, idx) in slices" :key="idx" :class="CHART_PARTS.legendItem">
          <span
            :class="CHART_PARTS.legendSwatch"
            :data-color="slice.colorIndex"
            aria-hidden="true"
          />
          <span>{{ slice.label }}</span>
        </span>
      </template>
      <template v-else>
        <span v-for="(s, idx) in series" :key="s.id" :class="CHART_PARTS.legendItem">
          <span
            :class="CHART_PARTS.legendSwatch"
            :data-color="chartColorIndex(s, idx)"
            aria-hidden="true"
          />
          <span>{{ s.label }}</span>
        </span>
      </template>
    </figcaption>
  </figure>
</template>
