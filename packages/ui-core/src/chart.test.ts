import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chartAreaPath,
  chartBars,
  chartColorIndex,
  chartLabelEvery,
  chartPlaceX,
  chartRuns,
  chartScale,
  chartSlices,
  layOutChart,
} from "./chart.ts";

const PLOT = { left: 40, top: 10, width: 400, height: 200 };
const series = (...data: number[]) => ({ id: "s", label: "Series", data });

test("a scale holds zero and every value, at round steps", () => {
  assert.deepEqual(chartScale([series(24, 38, 62)]), { min: 0, max: 75, ticks: [0, 25, 50, 75] });
  assert.deepEqual(chartScale([series(-12, 30)]).ticks, [-20, 0, 20, 40]);
  assert.deepEqual(chartScale([series(-5, -9)]).ticks, [-10, -5, 0]);
  assert.deepEqual(chartScale([series(0.1, 0.3)]).ticks, [0, 0.1, 0.2, 0.3]);
  assert.deepEqual(chartScale([series()]), { min: 0, max: 1, ticks: [0, 1] });
  assert.deepEqual(chartScale([series(Number.NaN, 4)]).ticks.at(-1), 4);
});

test("a line of close values is drawn over them, and not from zero", () => {
  const close = series(98.2, 98.6, 99.1, 98.9);
  const { ticks } = chartScale([close], true);
  assert.deepEqual(ticks, [98, 98.5, 99, 99.5]);
  assert.deepEqual(chartScale([series(-99.1, -98.2)], true).ticks, [-99.5, -99, -98.5, -98]);
  // Bars and areas start at zero, and so does a line that shows its changes from there.
  assert.equal(chartScale([close]).min, 0);
  assert.equal(chartScale([series(60, 100)], true).min, 0);
  assert.equal(chartScale([series(-1, 1)], true).min, -1);
  assert.deepEqual(chartScale([series(7, 7)], true), { min: 0, max: 7.5, ticks: [0, 2.5, 5, 7.5] });
  // No finer than the two decimals of the labels, which would be the same for two lines.
  assert.deepEqual(chartScale([series(98.2, 98.201)], true).ticks, [98.2, 98.21]);
  const drawn = (variant: "line" | "area") => layOutChart({ variant, series: [close] });
  assert.equal(drawn("line").zero, undefined);
  assert.notEqual(drawn("area").zero, undefined);
});

test("a series may be longer than a call takes arguments", () => {
  const long = Array.from({ length: 200_000 }, (_, index) => index % 100);
  assert.equal(chartScale([{ data: long }]).max, 100);
});

test("a series takes the color it asks for, or that of its place", () => {
  assert.equal(chartColorIndex(undefined, 0), 1);
  assert.equal(chartColorIndex(undefined, 7), 2);
  assert.equal(chartColorIndex(4, 0), 4);
  assert.equal(chartColorIndex(8, 0), 2);
  const colored = layOutChart({ series: [{ ...series(1, 2), colorIndex: 5 }] });
  assert.deepEqual([colored.lines[0]?.color, colored.legend[0]?.color], [5, 5]);
});

test("a group of bars has its middle over its category's label", () => {
  const all = [series(3, 4), { ...series(5, 6), id: "t" }];
  const bars = chartBars(all, 2, chartScale(all), PLOT);
  for (const index of [0, 1]) {
    const group = bars.filter(({ key }) => key.endsWith(` ${index}`));
    const left = Math.min(...group.map(({ x }) => x));
    const right = Math.max(...group.map(({ x, width }) => x + width));
    assert.ok(Math.abs((left + right) / 2 - chartPlaceX(index, 2, PLOT)) < 0.02);
  }
  const drawn = layOutChart({ variant: "bar", series: all, categories: ["A", "B"] });
  assert.deepEqual(
    drawn.categories.map(({ label }) => label),
    ["A", "B"],
  );
});

test("bars start at zero: a negative value goes down from it, and zero draws nothing", () => {
  const all = [series(20, 0, -20)];
  const scale = chartScale(all);
  assert.deepEqual([scale.min, scale.max], [-20, 20]);
  const [up, down, ...others] = chartBars(all, 3, scale, PLOT);
  assert.deepEqual(others, []);
  assert.deepEqual([up?.y, up?.height], [10, 100]);
  assert.deepEqual([down?.y, down?.height], [110, 100]);
});

test("an area closes at zero, and a value that is no number leaves a gap", () => {
  const data = [10, Number.NaN, -10];
  const scale = chartScale([{ data }]);
  const runs = chartRuns(data, 3, scale, PLOT);
  assert.equal(runs.length, 2);
  assert.equal(
    chartAreaPath(
      [
        { x: 1, y: 2 },
        { x: 3, y: 4 },
      ],
      9,
    ),
    "M 1 9 L 1 2 L 3 4 L 3 9 Z",
  );
  const { areas, lines, zero } = layOutChart({ variant: "area", series: [series(...data)] });
  assert.ok(zero !== undefined && areas.every(({ d }) => d.split(" L ")[0]?.endsWith(` ${zero}`)));
  // One value alone is a dot.
  assert.ok(lines.every(({ d }) => d.endsWith("h 0")));
});

test("slices go round once, and a value without a size has none", () => {
  const center = { x: 50, y: 50 };
  const slices = chartSlices([1, 0, 3, -2], center, 40, 0);
  assert.deepEqual(
    slices.map(({ index }) => index),
    [0, 2],
  );
  assert.ok(slices[0]?.d.startsWith("M 50 50 L 50 10"));
  assert.ok(slices[1]?.d.endsWith("50 10 Z"));
  assert.deepEqual(chartSlices([0], center, 40, 0), []);
  // The color of the series is that of its first slice.
  const donut = layOutChart({ variant: "donut", series: [{ ...series(1, 1), colorIndex: 6 }] });
  assert.deepEqual(
    donut.slices.map(({ color }) => color),
    [6, 1],
  );
});

test("the table has every value with its series and its category", () => {
  const { table } = layOutChart({
    series: [
      { id: "a", label: "Revenue", data: [1234.5, 2] },
      { id: "b", label: "Cost", data: [-3] },
    ],
    categories: ["Q1"],
  });
  const format = new Intl.NumberFormat(navigator.language, { maximumFractionDigits: 2 });
  assert.deepEqual(
    table.columns.map(({ label }) => label),
    ["Revenue", "Cost"],
  );
  assert.deepEqual(
    table.rows.map(({ label, values }) => [label, ...values]),
    [
      ["Q1", format.format(1234.5), format.format(-3)],
      ["2", "2", "–"],
    ],
  );
});

test("labels that would run together are left out, and all of them without an axis", () => {
  assert.equal(chartLabelEvery(30, 10, 400), 1);
  assert.equal(chartLabelEvery(90, 10, 400), 3);
  const days = Array.from({ length: 31 }, (_, day) => `March ${day + 1}`);
  const all = [series(...days.map((_, day) => day))];
  assert.ok(layOutChart({ series: all, categories: days }).categories.length < 11);
  const bare = layOutChart({ series: all, categories: days, showAxis: false, showGrid: false });
  assert.deepEqual([bare.categories, bare.ticks, bare.grid, bare.left], [[], [], [], 0]);
});
