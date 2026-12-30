import assert from "node:assert/strict";
import { test } from "node:test";
import {
  areaPoints,
  chartBars,
  chartColor,
  chartCount,
  chartDescription,
  chartScale,
  chartSlices,
  labelEvery,
  linePoints,
  placeX,
  valueY,
} from "./chartLayout.ts";

const plot = { left: 40, top: 10, width: 300, height: 200 };
const web = { label: "Web", data: [120, -45, 0, Number.NaN] };
const apps = { label: "Apps", data: [60, 30, -90, 45] };
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

// behavior: Chart.alignsLabels
test("a category's label is under the middle of its bars, and under its line's point", () => {
  const scale = chartScale([apps, apps]);
  for (const rtl of [false, true]) {
    const bars = chartBars([apps, apps], 4, scale, plot, rtl);
    const [run = []] = linePoints(apps.data, 4, scale, plot, rtl);
    for (const index of [0, 1, 2, 3]) {
      const label = placeX(index, 4, plot, rtl);
      const group = bars.filter((bar) => bar.index === index);
      const left = Math.min(...group.map(({ x }) => x));
      const right = Math.max(...group.map(({ x, width }) => x + width));
      assert.equal(group.length, 2);
      assert.ok(near((left + right) / 2, label));
      assert.equal(run[index]?.x, label);
      assert.ok(left >= plot.left && right <= plot.left + plot.width);
    }
  }
  // The first category is where reading starts.
  assert.ok(placeX(0, 4, plot, false) < placeX(3, 4, plot, false));
  assert.ok(placeX(0, 4, plot, true) > placeX(3, 4, plot, true));
});

// behavior: Chart.drawsFromZero
test("bars start at zero, a negative one goes down from it, and a zero has none", () => {
  const scale = chartScale([web]);
  const zero = valueY(0, scale, plot);
  const bars = chartBars([web], 4, scale, plot, false);
  assert.deepEqual(
    bars.map(({ index }) => index),
    [0, 1],
  );
  const [up, down] = bars;
  assert.ok(up && near(up.y + up.height, zero) && near(up.y, valueY(120, scale, plot)));
  assert.ok(down && near(down.y, zero) && near(down.y + down.height, valueY(-45, scale, plot)));
  const [run = []] = linePoints(web.data, 4, scale, plot, false);
  const area = areaPoints(run, zero);
  assert.equal(area[0]?.y, zero);
  assert.equal(area.at(-1)?.y, zero);
});

// behavior: Chart.showsCloseValues
test("a line of close values is drawn over them, and not from zero", () => {
  const close = { label: "", data: [98.2, 98.6, 99.1, 98.9] };
  assert.deepEqual(chartScale([close], true).ticks, [98, 98.5, 99, 99.5]);
  assert.equal(chartScale([close]).min, 0);
  assert.equal(chartScale([{ label: "", data: [60, 100] }], true).min, 0);
  assert.equal(chartScale([{ label: "", data: [7, 7] }], true).min, 0);
  assert.deepEqual(chartScale([{ label: "", data: [98.2, 98.201] }], true).ticks, [98.2, 98.21]);
});

test("a series may be longer than a call takes arguments", () => {
  const data = Array.from({ length: 200_000 }, (_, index) => index % 100);
  assert.equal(chartScale([{ label: "", data }]).max, 100);
});

test("a scale holds every value in round steps, with a tick at zero", () => {
  assert.deepEqual(chartScale([web, apps]), { min: -100, max: 200, ticks: [-100, 0, 100, 200] });
  assert.deepEqual(chartScale([{ label: "", data: [3, 7] }]).ticks, [0, 2.5, 5, 7.5]);
  assert.deepEqual(chartScale([{ label: "", data: [-0.3, -0.1] }]).ticks, [-0.3, -0.2, -0.1, 0]);
  for (const data of [[5], [-5], [0], [], [0.004, -12], [1e9, 1]]) {
    const { min, max, ticks } = chartScale([{ label: "", data }]);
    assert.ok(ticks.includes(0) && max > min, String(data));
    assert.ok(
      data.every((value) => value >= min && value <= max),
      String(data),
    );
  }
});

test("a value that is no number leaves a gap in the line", () => {
  const scale = chartScale([web]);
  const runs = linePoints([1, Number.NaN, 2, 3], 4, scale, plot, false);
  assert.deepEqual(
    runs.map((run) => run.length),
    [1, 2],
  );
  assert.deepEqual(linePoints([], 4, scale, plot, false), []);
  assert.equal(chartCount([web], 6), 6);
  assert.equal(chartCount([]), 0);
});

test("a series has the color it asks for, and its place's without one", () => {
  assert.deepEqual(
    [undefined, 1, 4, 6, 7, 0].map((wanted) => chartColor(wanted, 2)),
    [2, 0, 3, 5, 0, 5],
  );
  assert.equal(chartColor(undefined, 6), 0);
});

test("a pie has a slice for each value above zero, and one value fills it", () => {
  const slices = chartSlices([3, 0, -2, 1], { x: 50, y: 50 }, 40, 0);
  assert.deepEqual(
    slices.map(({ index, value }) => [index, value]),
    [
      [0, 3],
      [3, 1],
    ],
  );
  assert.equal(chartSlices([5], { x: 50, y: 50 }, 40, 20).length, 1);
  assert.deepEqual(chartSlices([0], { x: 50, y: 50 }, 40, 0), []);
});

test("labels that would run together are left out in turn", () => {
  assert.equal(labelEvery(30, 6, 300), 1);
  assert.equal(labelEvery(60, 12, 300), 3);
  assert.equal(labelEvery(30, 0, 300), 1);
});

// behavior: Chart.readsValues
test("a chart in words has every value with its series and its category", () => {
  const german = new Intl.NumberFormat("de");
  assert.equal(
    chartDescription(
      "Profit",
      [
        { label: "Web", data: [1200.5, -45] },
        { label: "Apps", data: [0, Number.NaN, 7] },
      ],
      ["Jan", "Feb"],
      (value) => german.format(value),
    ),
    "Profit. Web: Jan 1.200,5, Feb -45. Apps: Jan 0, 3 7",
  );
});
