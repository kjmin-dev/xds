import { describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Mount } from "../behavior.ts";

const figure = (name: string) => page.getByRole("figure", { name });

/** The boxes of the parts of a chart of this class, as the page has them. */
const boxes = (name: string, part: string) =>
  [...figure(name).element().querySelectorAll(`.acme-chart__${part}`)].map((element) => ({
    text: element.textContent,
    color: element.getAttribute("data-color"),
    box: element.getBoundingClientRect(),
  }));

const middle = ({ left, right }: DOMRect) => (left + right) / 2;

const zeroLine = (name: string) => {
  const box = boxes(name, "zero")[0]?.box;
  if (!box) throw new Error("no line at zero");
  return box.top;
};

/** The bars of Q1, Q3 and Q4, each of the two series; Q2's first is zero and has none. */
const quarters = (name: string) => {
  const bars = boxes(name, "bar");
  const web = bars.filter(({ color }) => color === "1").map(({ box }) => box);
  const native = bars.filter(({ color }) => color === "5").map(({ box }) => box);
  return { web, native };
};

export function describeChart(mount: Mount) {
  describe("Chart", () => {
    // behavior: Chart.readsValues
    test("a table says every value with its series and its category", async () => {
      await mount("chart");
      const table = figure("Revenue trend").getByRole("table", { name: "Revenue trend" });
      const rows = table.getByRole("row").elements();
      expect(rows.map((row) => [...row.children].map((cell) => cell.textContent?.trim()))).toEqual([
        ["", "Web", "Native"],
        ["Q1", "40", "10"],
        ["Q2", "0", "30"],
        ["Q3", "-20", "-40"],
        ["Q4", "1,200", "600"],
      ]);
      await expect.element(table.getByRole("columnheader", { name: "Native" })).toBeInTheDocument();
      await expect.element(table.getByRole("rowheader", { name: "Q3" })).toBeInTheDocument();
      // The drawing and the legend say nothing more.
      const share = figure("Platform share");
      expect(share.getByText("Browser").elements()).toHaveLength(2);
      expect(share.getByRole("rowheader").elements()).toHaveLength(2);
    });

    // behavior: Chart.alignsLabels
    test("a category's label is under the middle of its bars, and under a line's point", async () => {
      await mount("chart");
      await expect.element(figure("Revenue bars")).toBeVisible();
      const labels = boxes("Revenue bars", "category");
      expect(labels.map(({ text }) => text?.trim())).toEqual(["Q1", "Q2", "Q3", "Q4"]);
      const { web, native } = quarters("Revenue bars");
      // Q1, Q3 and Q4 have a bar of each series, whose group's middle is the label's.
      const second = [native[0], native[2], native[3]];
      [labels[0], labels[2], labels[3]].forEach((label, index) => {
        const [first, last] = [web[index], second[index]];
        if (!label || !first || !last) throw new Error("a bar is missing");
        expect(Math.abs((first.left + last.right) / 2 - middle(label.box))).toBeLessThan(1);
      });
      const line = boxes("Revenue trend", "line")[0]?.box;
      const under = boxes("Revenue trend", "category");
      // The line runs from the first label's middle to the last one's.
      expect(Math.abs((line?.left ?? 0) - middle(under[0]?.box as DOMRect))).toBeLessThan(2);
      expect(Math.abs((line?.right ?? 0) - middle(under[3]?.box as DOMRect))).toBeLessThan(2);
    });

    // behavior: Chart.drawsFromZero
    test("bars and areas start at zero, and a zero draws nothing", async () => {
      await mount("chart");
      await expect.element(figure("Revenue bars")).toBeVisible();
      const zero = zeroLine("Revenue bars");
      const { web, native } = quarters("Revenue bars");
      expect([web.length, native.length]).toEqual([3, 4]);
      for (const up of [web[0], web[2], native[0], native[1], native[3]]) {
        expect(Math.abs((up?.bottom ?? 0) - zero)).toBeLessThan(1);
        expect(up?.top).toBeLessThan(zero);
      }
      for (const down of [web[1], native[2]]) {
        expect(Math.abs((down?.top ?? 0) - zero)).toBeLessThan(1);
        expect(down?.bottom).toBeGreaterThan(zero);
      }
      // An area goes over zero and under it, where the values do.
      const area = boxes("Revenue area", "area")[1]?.box;
      const level = zeroLine("Revenue area");
      expect(area?.top).toBeLessThan(level);
      expect(area?.bottom).toBeGreaterThan(level);
    });

    // behavior: Chart.showsCloseValues
    test("a line of close values is drawn over them, on an axis without zero", async () => {
      await mount("chart");
      await expect.element(figure("Uptime")).toBeVisible();
      expect(boxes("Uptime", "tick").map(({ text }) => text)).toEqual(["98", "98.5", "99", "99.5"]);
      expect(boxes("Uptime", "zero")).toEqual([]);
      const plot = figure("Uptime").element().querySelector("svg")?.getBoundingClientRect();
      const line = boxes("Uptime", "line")[0]?.box;
      expect(line?.height).toBeGreaterThan((plot?.height ?? Infinity) / 3);
      // The other lines cross zero, or show their changes from there.
      expect(boxes("Revenue trend", "zero")).toHaveLength(1);
    });

    test("reads from the right in a right-to-left page", async () => {
      await mount("chart");
      const name = "From the right";
      await expect.element(figure(name)).toBeVisible();
      const labels = boxes(name, "category").map(({ box }) => middle(box));
      expect(labels).toEqual(labels.toSorted((a, b) => b - a));
      const { web, native } = quarters(name);
      expect(web[0]?.left).toBeGreaterThan(native[0]?.left ?? Infinity);
      const ticks = boxes(name, "tick");
      const chart = figure(name).element().getBoundingClientRect();
      for (const { box } of ticks) expect(box.left).toBeGreaterThan(middle(chart));
    });
  });
}
