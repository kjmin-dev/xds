import assert from "node:assert/strict";
import { test } from "node:test";
import {
  chartAreaPoints,
  chartBarRects,
  chartColorIndex,
  chartDomain,
  chartLinePoints,
  chartPieSlices,
} from "./chart.ts";

test("chartDomain and cartesian geometry helpers compute finite SVG coordinates", () => {
  const series = [
    { id: "s1", label: "Revenue", data: [10, 40, 30] },
    { id: "s2", label: "Cost", data: [5, 20, 15], colorIndex: 8 },
  ];
  const [s1, s2] = series;
  assert.ok(s1 && s2);
  assert.equal(chartColorIndex(s1, 0), 1);
  assert.equal(chartColorIndex(s2, 1), 2);
  const domain = chartDomain(series);
  assert.equal(domain.min, 0);
  assert.equal(domain.max, 40);
  assert.equal(domain.ticks.length, 4);
  assert.equal(chartLinePoints(s1.data, domain, 480, 220).split(" ").length, 3);
  assert.equal(chartAreaPoints(s1.data, domain, 480, 220).split(" ").length, 5);
  assert.equal(chartBarRects(series, domain, 480, 220).length, 6);
});

test("chartPieSlices computes pie and donut slices summing to 100%", () => {
  const series = [{ id: "share", label: "Share", data: [25, 75] }];
  const pie = chartPieSlices(series, ["A", "B"], 110, 110, 80, 0);
  assert.equal(pie.length, 2);
  assert.equal(pie[0]?.percent, 25);
  assert.equal(pie[1]?.percent, 75);
  assert.ok(pie[0]?.path.startsWith("M 110.00 110.00"));
  const donut = chartPieSlices(series, ["A", "B"], 110, 110, 80, 44);
  assert.equal(donut.length, 2);
  assert.ok(!donut[0]?.path.startsWith("M 110.00 110.00"));
});
