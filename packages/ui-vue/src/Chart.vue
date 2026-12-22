<script setup lang="ts">
import { CHART_PARTS, type ChartBaseProps, layOutChart, rootPart } from "@acme/ui-core";
import { computed } from "vue";
import { useDefaults } from "./defaults.ts";

export type { ChartColorIndex, ChartSeries, ChartVariant } from "@acme/ui-core";
export type ChartProps = ChartBaseProps;

// Values as lines, areas, bars, or the slices of a pie or a donut. Bars and areas start at zero,
// and a negative value goes down from it.
const props = withDefaults(defineProps<ChartProps>(), {
  variant: undefined,
  categories: undefined,
  height: undefined,
  showGrid: true,
  showLegend: true,
  showAxis: true,
});

const options = useDefaults("Chart", () => ({ variant: props.variant }), { variant: "line" });
const variant = computed(() => options.value.variant);
const chart = computed(() => layOutChart({ ...props, variant: variant.value }));
</script>

<template>
  <figure :aria-label="label" :data-variant="variant" :class="rootPart('Chart')">
    <svg
      :class="CHART_PARTS.svg"
      :viewBox="`0 0 ${chart.width} ${chart.height}`"
      :height="chart.height"
      :data-round="chart.round ? '' : undefined"
      aria-hidden="true"
    >
      <line
        v-for="y in chart.grid"
        :key="y"
        :class="CHART_PARTS.grid"
        :x1="chart.left"
        :x2="chart.right"
        :y1="y"
        :y2="y"
      />
      <text
        v-for="tick in chart.ticks"
        :key="tick.y"
        :class="CHART_PARTS.tick"
        :x="tick.x"
        :y="tick.y"
        :style="{ transformOrigin: `${tick.x}px 0` }"
      >
        {{ tick.label }}
      </text>
      <text
        v-for="category in chart.categories"
        :key="category.key"
        :class="CHART_PARTS.category"
        :x="category.x"
        :y="category.y"
        :style="{ transformOrigin: `${category.x}px 0` }"
      >
        {{ category.label }}
      </text>
      <path
        v-for="area in chart.areas"
        :key="area.key"
        :class="CHART_PARTS.area"
        :data-color="area.color"
        :d="area.d"
      />
      <rect
        v-for="bar in chart.bars"
        :key="bar.key"
        :class="CHART_PARTS.bar"
        :data-color="bar.color"
        :x="bar.x"
        :y="bar.y"
        :width="bar.width"
        :height="bar.height"
      />
      <!-- Over the bars and the areas, which start at it. -->
      <line
        v-if="chart.zero !== undefined"
        :class="CHART_PARTS.zero"
        :x1="chart.left"
        :x2="chart.right"
        :y1="chart.zero"
        :y2="chart.zero"
      />
      <path
        v-for="line in chart.lines"
        :key="line.key"
        :class="CHART_PARTS.line"
        :data-color="line.color"
        :d="line.d"
      />
      <path
        v-for="slice in chart.slices"
        :key="slice.key"
        :class="CHART_PARTS.slice"
        :data-color="slice.color"
        :d="slice.d"
      />
    </svg>
    <!-- The values, for assistive technology, which cannot read the drawing. -->
    <div :class="[CHART_PARTS.table, 'sr-only']">
      <table :aria-label="label">
        <thead>
          <tr>
            <td />
            <th v-for="column in chart.table.columns" :key="column.key" scope="col">
              {{ column.label }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in chart.table.rows" :key="row.key">
            <th scope="row">{{ row.label }}</th>
            <td v-for="(value, index) in row.values" :key="index">{{ value }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <!-- The table names the series too, beside their values. -->
    <figcaption v-if="showLegend" :class="CHART_PARTS.legend" aria-hidden="true">
      <span v-for="item in chart.legend" :key="item.key" :class="CHART_PARTS.legendItem">
        <span :class="CHART_PARTS.legendSwatch" :data-color="item.color" />
        <span>{{ item.label }}</span>
      </span>
    </figcaption>
  </figure>
</template>
