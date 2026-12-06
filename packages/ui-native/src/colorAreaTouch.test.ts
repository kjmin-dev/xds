import assert from "node:assert/strict";
import { test } from "node:test";
import { type AreaTouch, endTouch, followTouch } from "./colorAreaTouch.ts";

function recorded() {
  const reports: [number, number, boolean][] = [];
  const touch: AreaTouch = { last: undefined };
  const report = (x: number, y: number, end: boolean) => {
    reports.push([x, y, end]);
  };
  return { reports, touch, report };
}

test("a tap that never moved ends with one choice, where it landed", () => {
  const { reports, touch, report } = recorded();
  followTouch(touch, { x: 40, y: 12 }, report);
  // The pan failed without starting: the event's own point is not one the area followed.
  endTouch(touch, { x: 0, y: 0, canceled: true }, report);
  assert.deepEqual(reports, [
    [40, 12, false],
    [40, 12, true],
  ]);
});

test("a drag ends with one choice, where the finger left", () => {
  const { reports, touch, report } = recorded();
  followTouch(touch, { x: 40, y: 12 }, report);
  followTouch(touch, { x: 60, y: 20 }, report);
  followTouch(touch, { x: 90, y: 34 }, report);
  endTouch(touch, { x: 92, y: 35, canceled: false }, report);
  assert.deepEqual(reports, [
    [40, 12, false],
    [60, 20, false],
    [90, 34, false],
    [92, 35, true],
  ]);
});

test("a drag the system took away ends with the color it last showed", () => {
  const { reports, touch, report } = recorded();
  followTouch(touch, { x: 40, y: 12 }, report);
  followTouch(touch, { x: 60, y: 20 }, report);
  endTouch(touch, { x: 0, y: 0, canceled: true }, report);
  assert.deepEqual(reports, [
    [40, 12, false],
    [60, 20, false],
    [60, 20, true],
  ]);
});

test("a touch the area never took chooses nothing, and each touch ends once", () => {
  const { reports, touch, report } = recorded();
  endTouch(touch, { x: 10, y: 10, canceled: true }, report);
  assert.deepEqual(reports, []);
  followTouch(touch, { x: 5, y: 5 }, report);
  endTouch(touch, { x: 5, y: 5, canceled: false }, report);
  endTouch(touch, { x: 5, y: 5, canceled: false }, report);
  assert.deepEqual(reports, [
    [5, 5, false],
    [5, 5, true],
  ]);
});
